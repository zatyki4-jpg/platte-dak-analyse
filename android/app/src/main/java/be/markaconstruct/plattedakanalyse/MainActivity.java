package be.markaconstruct.plattedakanalyse;

import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.content.FileProvider;
import com.android.billingclient.api.*;
import org.json.JSONObject;
import java.io.File;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public final class MainActivity extends Activity {
    private static final String HOME = "https://platte-dak-analyse-production.up.railway.app/";
    private static final String HOST = "platte-dak-analyse-production.up.railway.app";
    private static final String PRODUCT = "pda_monthly_10";
    private static final int PICK_PHOTO = 100;
    private static final int SAVE_REPORT = 101;
    private WebView web;
    private BillingClient billing;
    private volatile String purchaseToken = "";
    private ProductDetails productDetails;
    private String offerToken;
    private String formattedPrice = "";
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;
    private String pendingCsv;
    private LinearLayout root;
    private LinearLayout offline;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(15,15,15));
        root.setOnApplyWindowInsetsListener((view,insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
                view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            } else { view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom()); }
            return insets;
        });
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(15,15,15));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(true);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.getSettings().setSupportMultipleWindows(false);
        web.getSettings().setSafeBrowsingEnabled(true);
        android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.addJavascriptInterface(new BillingBridge(),"PdaAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri=request.getUrl();
                if (trusted(uri)) return false;
                if (request.isForMainFrame() && ("https".equals(uri.getScheme()) || "mailto".equals(uri.getScheme()))) openExternal(uri);
                return true;
            }
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri=request.getUrl();
                if (trusted(uri) || ("https".equals(uri.getScheme()) && ("fonts.googleapis.com".equals(uri.getHost()) || "fonts.gstatic.com".equals(uri.getHost())))) return null;
                return new android.webkit.WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new java.io.ByteArrayInputStream(new byte[0]));
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {
                if(request.isForMainFrame()) { web.setVisibility(View.GONE); offline.setVisibility(View.VISIBLE); }
            }
            @Override public void onPageFinished(WebView view,String url) { if(trusted(Uri.parse(url))) notifyWeb("ready",formattedPrice); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if(fileCallback!=null) fileCallback.onReceiveValue(null);
                fileCallback=callback;
                try {
                    Intent picker=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
                    if(params.isCaptureEnabled()) {
                        File directory=new File(getCacheDir(),"photos");
                        if(!directory.exists() && !directory.mkdirs()) throw new java.io.IOException("Photo directory unavailable");
                        File photo=File.createTempFile("roof_",".jpg",directory);
                        cameraUri=FileProvider.getUriForFile(MainActivity.this,getPackageName()+".files",photo);
                        Intent camera=new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
                        camera.putExtra(android.provider.MediaStore.EXTRA_OUTPUT,cameraUri);
                        camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivityForResult(camera,PICK_PHOTO);
                    } else { cameraUri=null; startActivityForResult(picker,PICK_PHOTO); }
                } catch(Exception error) { fileCallback.onReceiveValue(null); fileCallback=null; notifyWeb("error","PHOTO_PICKER_UNAVAILABLE"); }
                return true;
            }
        });
        root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        offline=new LinearLayout(this); offline.setOrientation(LinearLayout.VERTICAL); offline.setPadding(32,32,32,32);
        TextView message=new TextView(this); message.setText(R.string.offline); message.setTextColor(Color.WHITE); offline.addView(message);
        Button retry=new Button(this); retry.setText(R.string.retry); retry.setOnClickListener(v -> {offline.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);web.loadUrl(HOME);}); offline.addView(retry);offline.setVisibility(View.GONE);root.addView(offline);
        setContentView(root);
        billing=BillingClient.newBuilder(this)
            .setListener((result,purchases) -> {
                if(result.getResponseCode()==BillingClient.BillingResponseCode.OK && purchases!=null) handlePurchases(purchases);
                else if(result.getResponseCode()==BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) restore();
                else if(result.getResponseCode()!=BillingClient.BillingResponseCode.USER_CANCELED) notifyWeb("error","BILLING_UNAVAILABLE");
            })
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection().build();
        connectBilling();
        web.loadUrl(HOME);
    }
    private boolean trusted(Uri uri) { return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && (uri.getPort()==-1 || uri.getPort()==443); }
    private void connectBilling() {
        billing.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult result) {
                if(result.getResponseCode()==BillingClient.BillingResponseCode.OK) { loadProduct(false);restore(); }
                else notifyWeb("error","BILLING_UNAVAILABLE");
            }
            @Override public void onBillingServiceDisconnected() { notifyWeb("error","BILLING_UNAVAILABLE"); }
        });
    }
    private void loadProduct(boolean purchaseAfter) {
        QueryProductDetailsParams.Product product=QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.SUBS).build();
        billing.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(product)).build(),(result,details) -> {
            if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK || details.getProductDetailsList().isEmpty()) {notifyWeb("error","PRODUCT_UNAVAILABLE");return;}
            productDetails=details.getProductDetailsList().get(0); offerToken=null;
            List<ProductDetails.SubscriptionOfferDetails> offers=productDetails.getSubscriptionOfferDetails();
            if(offers!=null) for(ProductDetails.SubscriptionOfferDetails offer:offers) {
                if("monthly".equals(offer.getBasePlanId()) && offer.getOfferId()==null) {
                    List<ProductDetails.PricingPhase> phases=offer.getPricingPhases().getPricingPhaseList();
                    if(!phases.isEmpty()) { formattedPrice=phases.get(phases.size()-1).getFormattedPrice();offerToken=offer.getOfferToken();break; }
                }
            }
            if(offerToken==null) {notifyWeb("error","PRODUCT_UNAVAILABLE");return;}
            notifyWeb("price",formattedPrice);
            if(purchaseAfter) runOnUiThread(this::launchPurchase);
        });
    }
    private void launchPurchase() {
        if(productDetails==null || offerToken==null) {notifyWeb("error","PRODUCT_UNAVAILABLE");return;}
        BillingFlowParams.ProductDetailsParams item=BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(productDetails).setOfferToken(offerToken).build();
        BillingResult result=billing.launchBillingFlow(this,BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(item)).build());
        if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK) notifyWeb("error","BILLING_UNAVAILABLE");
    }
    private void restore() {
        if(billing==null || !billing.isReady()) return;
        billing.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),(result,purchases) -> {
            if(result.getResponseCode()==BillingClient.BillingResponseCode.OK) handlePurchases(purchases);
            else notifyWeb("error","BILLING_UNAVAILABLE");
        });
    }
    private void handlePurchases(List<Purchase> purchases) {
        String found=""; boolean pending=false;
        for(Purchase purchase:purchases) if(purchase.getProducts().contains(PRODUCT)) {
            if(purchase.getPurchaseState()==Purchase.PurchaseState.PURCHASED) {found=purchase.getPurchaseToken();break;}
            if(purchase.getPurchaseState()==Purchase.PurchaseState.PENDING) pending=true;
        }
        purchaseToken=found;
        notifyWeb(pending && found.isEmpty()?"pending":"purchase","");
    }
    private void notifyWeb(String type,String value) {
        runOnUiThread(() -> {
            if(web==null || !trusted(Uri.parse(web.getUrl()==null?HOME:web.getUrl()))) return;
            String payload="{\"type\":"+JSONObject.quote(type)+",\"value\":"+JSONObject.quote(value)+"}";
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('pda-billing',{detail:"+payload+"}));",null);
        });
    }
    private void openExternal(Uri uri) { try {startActivity(new Intent(Intent.ACTION_VIEW,uri));} catch(ActivityNotFoundException error) {notifyWeb("error","LINK_UNAVAILABLE");} }
    public final class BillingBridge {
        @JavascriptInterface public String getPurchaseToken() {return purchaseToken;}
        @JavascriptInterface public String getPrice() {return formattedPrice;}
        @JavascriptInterface public void buy() {runOnUiThread(() -> {if(billing.isReady()) loadProduct(true);else {notifyWeb("error","BILLING_UNAVAILABLE");connectBilling();}});}
        @JavascriptInterface public void restorePurchases() {runOnUiThread(() -> {if(billing.isReady()) restore();else connectBilling();});}
        @JavascriptInterface public void manageSubscription() {runOnUiThread(() -> openExternal(Uri.parse("https://play.google.com/store/account/subscriptions?sku="+PRODUCT+"&package="+getPackageName())));}
        @JavascriptInterface public void exportCsv(String csv,String name) {
            if(csv==null || csv.length()>1000000) return;
            runOnUiThread(() -> {pendingCsv=csv;try {startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/csv").putExtra(Intent.EXTRA_TITLE,"pda_analyse.csv"),SAVE_REPORT);}catch(ActivityNotFoundException error){pendingCsv=null;notifyWeb("error","EXPORT_UNAVAILABLE");}});
        }
    }
    @Override protected void onResume() {super.onResume();if(billing!=null && billing.isReady()) restore();}
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode==PICK_PHOTO && fileCallback!=null) {
            Uri selected=resultCode==RESULT_OK?(cameraUri!=null?cameraUri:(data==null?null:data.getData())):null;
            fileCallback.onReceiveValue(selected==null?null:new Uri[]{selected});fileCallback=null;cameraUri=null;
        }
        if(requestCode==SAVE_REPORT) {
            if(resultCode==RESULT_OK && data!=null && data.getData()!=null && pendingCsv!=null) {
                try(OutputStream output=getContentResolver().openOutputStream(data.getData())) {
                    if(output!=null) output.write(pendingCsv.getBytes(StandardCharsets.UTF_8));
                } catch(Exception error) {notifyWeb("error","EXPORT_UNAVAILABLE");}
            }
            pendingCsv=null;
        }
    }
    @Override public void onBackPressed() {if(web.canGoBack()) web.goBack();else super.onBackPressed();}
    @Override protected void onDestroy() {if(fileCallback!=null) fileCallback.onReceiveValue(null);if(billing!=null) billing.endConnection();web.removeJavascriptInterface("PdaAndroid");web.destroy();web=null;super.onDestroy();}
}
