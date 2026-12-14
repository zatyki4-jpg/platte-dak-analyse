'use strict';
// Each row describes the same visual feature in PL, NL and EN, in that order.
const surface={
 BITUMEN:['Pokrycie przypomina papę bitumiczną.','De dakbedekking lijkt op een bitumineuze dakbaan.','The covering appears to be bituminous roofing felt.'],
 EPDM:['Pokrycie przypomina membranę EPDM.','De dakbedekking lijkt op een EPDM-membraan.','The covering looks like an EPDM membrane.'],
 SYNTHETIC:['Pokrycie przypomina membranę z tworzywa sztucznego.','Het lijkt om een kunststof dakbaan te gaan.','The covering appears to be a synthetic membrane.'],
 LIQUID:['Powierzchnia przypomina izolację nakładaną w płynie.','Het oppervlak lijkt op een vloeibaar aangebrachte afdichting.','The surface resembles a liquid-applied waterproofing system.'],
 GRAVEL:['Widać warstwę żwiru. Rodzaju hydroizolacji nie można potwierdzić.','Er is grind zichtbaar. Het type afdichting is niet te bepalen.','Gravel is visible. The waterproofing type is unclear.'],
 GREEN:['Widać roślinność. Rodzaju hydroizolacji nie można potwierdzić.','Er is begroeiing zichtbaar. Het type afdichting is niet te bepalen.','Vegetation is visible. The waterproofing type is unclear.'],
 PAVERS:['Widać płyty nawierzchniowe. Rodzaju hydroizolacji nie można potwierdzić.','Er zijn tegels zichtbaar. Het type afdichting is niet te bepalen.','Paving slabs are visible. The waterproofing type is unclear.'],
 UNKNOWN:['Nie można rozpoznać materiału z tego ujęcia.','Het materiaal is op deze foto niet herkenbaar.','The material cannot be identified in this view.']
};
const zones={
 TL:['U góry po lewej','Linksboven','Upper left'],TC:['U góry pośrodku','Midden bovenaan','Top centre'],TR:['U góry po prawej','Rechtsboven','Upper right'],
 ML:['Po lewej','Links','Left'],MC:['W środku kadru','Midden in beeld','Centre of frame'],MR:['Po prawej','Rechts','Right'],
 BL:['Na dole po lewej','Linksonder','Lower left'],BC:['Na dole pośrodku','Midden onderaan','Bottom centre'],BR:['Na dole po prawej','Rechtsonder','Lower right'],
 WHOLE:['W całym kadrze','Over het hele beeld','Throughout the frame'],UNKNOWN:['Miejsce nieczytelne','Plaats onduidelijk','Location unclear']
};
const details={
 SHEETS:['pasy pokrycia','dakbanen','roofing sheets'],
 LAP:['zakład pasów pokrycia','overlap tussen dakbanen','membrane lap'],
 PARAPET:['attyka','dakopstand aan de dakrand','parapet'],
 TURNUP:['wywinięcie hydroizolacji','opgetrokken dakafdichting','membrane upstand'],
 WALL:['połączenie ze ścianą','muuraansluiting','wall junction'],
 TRIM:['obróbka blacharska krawędzi','metalen dakrandprofiel','metal edge trim'],
 CAP:['nakrywa attyki','muurkap','parapet coping'],
 DRAIN:['wpust dachowy','dakafvoer','roof drain'],
 SCUPPER:['otwór odpływowy w attyce','afvoeropening in de dakopstand','outlet through the parapet'],
 PIPE:['przejście rury przez pokrycie','buisdoorvoer','pipe penetration'],
 SKYLIGHT:['połączenie przy świetliku','aansluiting aan het daklicht','rooflight junction'],
 CORNER:['narożnik wywinięcia','hoek van de opstand','upstand corner'],
 PATCH:['łata na pokryciu','herstelstuk','repair patch'],
 GRANULES:['posypka mineralna','minerale leislag','mineral granules'],
 FIELD:['powierzchnia pokrycia','dakvlak','roof surface'],
 OTHER:['inny detal wymagający identyfikacji','ander te identificeren detail','other detail requiring identification']
};
const signs={
 OPEN_LAP:['widoczna szczelina między warstwami na zakładzie','zichtbare opening tussen de lagen van de overlap','visible gap between layers at a lap'],
 LIFTED_LAP:['uniesiona krawędź zakładu','opstaande rand van een overlap','lifted edge of a lap'],
 TEAR:['rozerwane pokrycie z odsłoniętą warstwą poniżej','gescheurde dakafdichting met zichtbare onderlaag','torn membrane exposing an underlying layer'],
 PUNCTURE:['przebicie pokrycia z widocznym materiałem pod spodem','doorboring met zichtbaar onderliggend materiaal','puncture exposing material beneath the membrane'],
 SPLIT:['widoczne rozwarcie pęknięcia w pokryciu','zichtbaar openstaande scheur in de afdichting','open split in the membrane'],
 DETACHED_TURNUP:['wywinięcie odstaje od podłoża','losgekomen opgetrokken afdichting','detached membrane upstand'],
 LOOSE_FLASHING:['odstająca obróbka blacharska','losgekomen slab of randprofiel','displaced flashing'],
 DRAIN_BLOCKED:['materiał zasłania otwór wpustu','materiaal bedekt de afvoeropening','debris covering the drain inlet'],
 DRAIN_GAP:['szczelina między wpustem a hydroizolacją','opening tussen de afvoer en de afdichting','gap between the drain and the waterproofing'],
 PIPE_GAP:['szczelina przy kołnierzu przejścia dachowego','opening aan de manchet van de doorvoer','gap at the penetration collar'],
 BLISTER:['wyraźne miejscowe wybrzuszenie pokrycia','duidelijke plaatselijke opbolling van de afdichting','distinct local bulge in the membrane'],
 FOLD:['fałda przechodząca przez zakład','plooi door de overlap','fold across a lap'],
 WEAR:['miejscowy ubytek warstwy ochronnej','plaatselijk verlies van de beschermlaag','local loss of protective surfacing'],
 WATER:['woda na pokryciu','water op de dakbedekking','water on the roof surface'],
 MARK:['różnica odcienia powierzchni','kleurverschil in het oppervlak','variation in surface colour'],
 UNEVEN:['miejscowa nierówność pokrycia','plaatselijke oneffenheid','local surface irregularity'],
 OTHER:['nietypowy fragment wymagający bliższych oględzin','afwijkende zone die nader onderzoek vraagt','unusual area requiring a closer look']
};
const checks={
 lap:['Poproś dekarza o sprawdzenie przyczepności na całej długości zakładu i zasięgu ewentualnego rozwarcia.','Laat een dakwerker de hechting langs de overlap en eventuele open kanaaltjes controleren.','Ask a roofer to check adhesion along the lap and look for open channels.'],
 breach:['Zleć pilne sprawdzenie zasięgu uszkodzenia i stanu warstw pod pokryciem.','Laat een dakwerker dringend de omvang van de schade en de onderliggende lagen controleren.','Ask a roofer to check the extent of the damage and underlying layers urgently.'],
 field:['Zleć dekarzowi sprawdzenie ciągłości i przyczepności pokrycia w tym miejscu.','Laat een dakwerker hier de continuïteit en hechting van de afdichting controleren.','Ask a roofer to check membrane continuity and adhesion here.'],
 edge:['Zleć sprawdzenie mocowania obróbki i zakończenia hydroizolacji przy krawędzi.','Laat de bevestiging van het profiel en de beëindiging van de afdichting nakijken.','Have the flashing fixings and membrane termination checked.'],
 turnup:['Dekarz powinien sprawdzić przyczepność wywinięcia oraz jego górne zakończenie.','Laat de hechting en de bovenzijde van de opgetrokken afdichting nakijken.','Ask a roofer to check the upstand bond and its top termination.'],
 drain:['Zleć sprawdzenie drożności wpustu oraz połączenia jego kołnierza z pokryciem.','Laat de vrije doorstroming en de aansluiting van de afvoerflens op de afdichting nakijken.','Have a roofer check the inlet for blockage and the flange connection to the membrane.'],
 pipe:['Zleć sprawdzenie połączenia kołnierza z rurą i pokryciem wokół całego przejścia.','Laat de aansluiting van de manchet op de buis en de afdichting rondom nakijken.','Have the collar checked all around where it meets the pipe and membrane.'],
 water:['Zdjęcie nie pokazuje, jak długo utrzymuje się woda. Jeśli problem się powtarza, zleć sprawdzenie odpływu i pomiar spadków.','Hoelang het water blijft staan, is onbekend. Laat bij herhaling de afvoer controleren en de helling opmeten.','The photo cannot show how long water remains. If it recurs, have drainage checked and falls measured.'],
 close:['Pokaż ten fragment z bliska wraz z otaczającym pokryciem, jeśli możesz zrobić to bezpiecznie.','Een scherpe detailfoto met een deel van de omliggende dakbedekking helpt bij de beoordeling.','A sharp close-up showing this area and some surrounding membrane would help.']
};
const copy={
 sheets:['Pokrycie ułożone w pasach.','Dakbedekking in banen.','Sheet roofing.'],
 gravel:['Warstwa balastowa ze żwiru.','Ballastlaag van grind.','Gravel ballast.'],
 pavers:['Nawierzchnia z płyt.','Tegelafwerking.','Paved surface.'],
 covered:['Pełnego układu dachu nie widać.','De volledige dakopbouw is niet zichtbaar.','The complete assembly is not visible.'],
 fine:['Podczas kolejnego przeglądu warto sprawdzić ten detal z bliska.','Laat dit detail bij het volgende onderhoud van dichtbij nakijken.','Have the detail checked at the next service.'],
 unclear:['Ujęcie nie pozwala potwierdzić, czy pokrycie jest w tym miejscu ciągłe.','De continuïteit van de afdichting is hier niet te bevestigen.','Membrane continuity cannot be confirmed here.'],
 gap:['Otwarty fragment wymaga sprawdzenia na miejscu.','Er is een plaatselijke opening zichtbaar. Laat de diepte ter plaatse nakijken.','A local opening is visible. Its depth needs checking on site.'],
 detail:['Zbliżenie detalu dachu płaskiego.','Detailopname van een plat dak.','Close-up of a flat roof detail.'],
 overview:['Widok ogólny dachu płaskiego.','Overzicht van een plat dak.','Overview of a flat roof.'],
 base:['Układu warstw i rodzaju konstrukcji nie można potwierdzić z tego ujęcia.','De volledige dakopbouw en draagconstructie zijn niet vast te stellen.','The full roof build-up and supporting structure cannot be confirmed.'],
 limits:['Do oceny zgodności z wytycznymi Buildwise i normami NBN potrzebne są dokumentacja i oględziny.','Voor een toetsing aan Buildwise-richtlijnen en NBN-normen zijn documenten en een plaatsbezoek nodig.','Checking against Buildwise guidance and NBN standards requires documentation and an inspection.'],
 slope:['Kierunek i wielkość spadku trzeba ustalić pomiarem.','De richting en grootte van de helling zijn niet vast te stellen op deze foto.','The photo cannot establish the direction or amount of fall.'],
 tight:['Zdjęcie nie potwierdza szczelności.','De waterdichtheid is niet vast te stellen op de foto.','The photo cannot establish watertightness.'],
 possible:['do sprawdzenia','te verifiëren','needs checking'],
 normal:['Widoczna linia zakładu sama w sobie nie świadczy o uszkodzeniu.','De zichtbare overlappingen tonen op zich geen duidelijke schade.','The lap pattern alone shows no clear damage.'],
 continuous:['W widocznym fragmencie pokrycie wygląda na ciągłe.','De zichtbare zone lijkt doorlopend bedekt.','The visible area appears continuously covered.'],
 low:['W czytelnym fragmencie nie widać otwarcia ani uszkodzenia pokrycia. Ocena dotyczy tylko tego miejsca.','Op de duidelijk zichtbare plek is geen opening of schade te zien. Dit geldt alleen voor die zone.','No opening or damage is apparent in the clearly visible area. This applies only to that area.'],
 uncertain:['Brakuje wyraźnych podstaw do określenia ryzyka.','Er is onvoldoende zichtbaar om het risico te bepalen.','There is too little clear evidence to determine the risk.'],
 leak:['Woda może tędy wnikać pod pokrycie.','Via die opening kan water binnendringen.','The opening may allow water to enter.'],
 damage:['W tym miejscu ciągłość hydroizolacji może być zagrożona.','De continuïteit van de afdichting kan hier in het gedrang komen.','Membrane continuity may be at risk here.'],
 blocked:['Przeszkoda może ograniczać odpływ wody.','De obstructie kan de afwatering beperken.','The obstruction may restrict drainage.'],
 mark:['Takie ślady nie potwierdzają zastoju wody.','Een kleurverschil of oneffenheid alleen bewijst geen plasvorming.','Colour variation or unevenness alone does not establish ponding.'],
 plainLap:['zakład papy','overlap van bitumineuze dakbanen','bituminous membrane lap'],
 none:['Nie widać wystarczająco dużo szczegółów.','Er zijn te weinig details zichtbaar.','Too little detail is visible.'],
 near:['Najwięcej informacji daje zbliżenie jednego detalu wraz z otoczeniem.','Een detailfoto met de directe omgeving geeft de meeste informatie.','A close-up of one detail with its surroundings is most useful.']
};
module.exports={surface,zones,details,signs,checks,copy};
