/**
 * Benchmark Corpus: 120 Norwegian SEO/AEO documents + 120 queries with ground truth.
 *
 * Design principles for publishable results:
 * - Documents clustered in 12 topic groups (10 docs each)
 * - Each group has 1 "gold" doc (ideal answer) and 9 "distractors" (same topic, different angle)
 * - Queries are designed to have a clear best-match but many plausible alternatives
 * - This mirrors real-world retrieval where corpus noise is the challenge
 *
 * Topic groups:
 *  1. Teknisk SEO (crawling, indexing, Core Web Vitals)
 *  2. B2B innholdsmarkedsføring (whitepapers, case studies, salgssyklus)
 *  3. Lokal SEO (GBP, NAP, lokale søk)
 *  4. Linkbygging (digital PR, outreach, gjesteposter)
 *  5. E-commerce SEO (produktsider, kategorier, schema)
 *  6. Schema markup (FAQ, HowTo, Product, Article)
 *  7. AI-søkemotorer / AEO (sitering, retrieval, visibility)
 *  8. Nøkkelordanalyse (søkeintent, clustering, volum)
 *  9. Konverteringsoptimalisering (CRO, landingssider, A/B-test)
 * 10. Internasjonalt SEO (hreflang, nordisk marked, flerspråklig)
 * 11. Innholdsstrategi (redaksjonell plan, content audit, topic clusters)
 * 12. SEO-analyse og rapportering (GA4, GSC, KPIer)
 */

export interface BenchmarkDocument {
  id: string;
  group: string;
  content: string;
  isGold?: boolean;
}

export interface BenchmarkQuery {
  id: string;
  query: string;
  expectedDocId: string;
  group: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

// ============================================================================
// GROUP 1: Teknisk SEO
// ============================================================================

const GROUP_1: BenchmarkDocument[] = [
  { id: 'tech-1', group: 'teknisk-seo', isGold: true, content: 'Core Web Vitals måler tre aspekter av brukeropplevelsen: Largest Contentful Paint (LCP) bør være under 2.5 sekunder, First Input Delay (FID) under 100 millisekunder, og Cumulative Layout Shift (CLS) under 0.1. Google bruker disse metrikkene som rangeringsfaktorer siden juni 2021. For norske nettsteder viser vår testing at LCP er den vanligste feilen, ofte forårsaket av store bilder uten lazy loading eller trege servere uten CDN.' },
  { id: 'tech-2', group: 'teknisk-seo', content: 'Crawl-budsjettet ditt bestemmer hvor mange sider Google crawler per dag. Store nettsteder med over 10 000 sider bør optimalisere crawl-budsjettet ved å blokkere unødvendige sider i robots.txt, fikse 404-feil, og sikre flat sidestruktur. Googlebot prioriterer sider med hyppige oppdateringer.' },
  { id: 'tech-3', group: 'teknisk-seo', content: 'JavaScript-rendering er en utfordring for SEO. Google kan rendre JavaScript, men det tar lengre tid og krever ekstra ressurser. Server-side rendering (SSR) eller static site generation (SSG) sikrer at innholdet er tilgjengelig for crawlere umiddelbart. Astro-rammeverket med Islands Architecture er et godt valg for SEO-vennlige nettsider.' },
  { id: 'tech-4', group: 'teknisk-seo', content: 'XML-sitemaps hjelper søkemotorer med å oppdage alle sider på nettstedet ditt. En sitemap bør inkludere alle kanoniske URLer, oppdateres automatisk, og sendes til Google Search Console. For store nettsteder med over 50 000 URLer bør du bruke sitemap-indekser.' },
  { id: 'tech-5', group: 'teknisk-seo', content: 'HTTPS er en rangeringsfaktor og en forutsetning for mange nettleser-APIer. Migrering fra HTTP til HTTPS krever 301-redirects, oppdaterte interne lenker, og ny innmelding i Google Search Console. Mixed content-feil er den vanligste feilen etter migrering.' },
  { id: 'tech-6', group: 'teknisk-seo', content: 'Strukturert data i form av JSON-LD hjelper søkemotorer med å forstå innholdet på sidene dine. Implementer minst Organization-schema på forsiden, Article-schema på bloggposter, og BreadcrumbList for navigasjon.' },
  { id: 'tech-7', group: 'teknisk-seo', content: 'Mobilvennlighet er kritisk etter Googles mobile-first indexering. Responsive design, touch-vennlige elementer med minst 44px klikkflate, og lesbar tekst uten zoom er minimumskrav. Googles Mobile-Friendly Test kan verifisere dette.' },
  { id: 'tech-8', group: 'teknisk-seo', content: 'Kanoniske URLer forhindrer duplisert innhold-problemer. Bruk rel=canonical for å peke til foretrukket versjon av en side. Vanlige feil inkluderer selv-refererende kanoniske som peker til feil URL, og kanoniske på paginerte sider.' },
  { id: 'tech-9', group: 'teknisk-seo', content: 'Intern lenkestruktur påvirker hvordan linkjuice fordeles på nettstedet. En flat hierarki der viktige sider er maksimalt 3 klikk fra forsiden er ideelt. Brødsmulestier gir både brukervennlighet og SEO-verdi.' },
  { id: 'tech-10', group: 'teknisk-seo', content: 'Sidehastigheit påvirker både rangeringer og konverteringsrate. Amazon fant at 100ms ekstra lastetid kostet 1% i salg. Optimaliseringstiltak inkluderer bildekomprimering med WebP-format, lazy loading, minifisering av CSS/JS, og bruk av CDN.' },
];

// ============================================================================
// GROUP 2: B2B Innholdsmarkedsføring
// ============================================================================

const GROUP_2: BenchmarkDocument[] = [
  { id: 'b2b-1', group: 'b2b-innhold', isGold: true, content: 'B2B-innholdsmarkedsføring i Norge krever tålmodighet. Salgssyklusen er typisk 3-6 måneder, og kjøpsbeslutningen involverer i snitt 6.8 personer. Whitepapers som adresserer bransje-spesifikke utfordringer konverterer 3x bedre enn generiske bloggposter. Vi analyserte 47 norske B2B-selskaper og fant at de som publiserer bransjerapporter med primærdata har 2.4x høyere organisk trafikk enn konkurrenter.' },
  { id: 'b2b-2', group: 'b2b-innhold', content: 'Account-based marketing (ABM) kombinerer salg og markedsføring for å nå spesifikke bedrifter. I nordisk kontekst fungerer ABM best for enterprise-salg med avtaler over 500 000 kr. LinkedIn er primærkanalen for å nå beslutningstakere.' },
  { id: 'b2b-3', group: 'b2b-innhold', content: 'Casestudier er det mest effektive innholdsformatet i B2B. En god casestudie følger problem-løsning-resultat-strukturen og inkluderer konkrete tall. Norske bedrifter er ofte tilbakeholdne med å dele resultater, noe som gjør casestudier ekstra verdifulle når de finnes.' },
  { id: 'b2b-4', group: 'b2b-innhold', content: 'B2B-nyhetsbrev har høyere åpningsrate enn B2C. Gjennomsnittlig åpningsrate for norske B2B-nyhetsbrev er 28%, mot 18% for B2C. Personalisering basert på bransje og rolle øker klikkraten med opptil 40%.' },
  { id: 'b2b-5', group: 'b2b-innhold', content: 'Thought leadership-innhold posisjonerer bedriften din som ekspert. Det handler ikke om å selge, men om å dele innsikt som hjelper målgruppen. LinkedIn-artikler fra CEO eller fageksperter genererer 3x mer engasjement enn bedriftssider.' },
  { id: 'b2b-6', group: 'b2b-innhold', content: 'Innholdsdistribusjon er like viktig som innholdsproduksjon i B2B. Organisk rekkevidde på LinkedIn er fallende, og betalte kampanjer med gated innhold (whitepapers, webinarer) er nødvendig for å nå nye målgrupper.' },
  { id: 'b2b-7', group: 'b2b-innhold', content: 'Marketing automation i B2B bruker lead scoring for å kvalifisere leads basert på atferd. En lead som laster ned en whitepaper, besøker prissiden, og åpner tre nyhetsbrev scorer høyere enn en som bare leser bloggposter.' },
  { id: 'b2b-8', group: 'b2b-innhold', content: 'Videomarkedsføring i B2B vokser raskt. Produktdemoer, kundeintervjuer og korte forklaringsvideoer konverterer godt. 73% av B2B-kjøpere sier at video påvirker deres kjøpsbeslutning.' },
  { id: 'b2b-9', group: 'b2b-innhold', content: 'B2B-kjøpsprosessen starter med research. 67% av beslutningsprosessen skjer før en kjøper kontakter en leverandør. Innhold som svarer på spørsmål i tidlig fase (awareness) bygger tillit som konverterer senere.' },
  { id: 'b2b-10', group: 'b2b-innhold', content: 'ROI-beregning for B2B-innholdsmarkedsføring er komplisert fordi salgssyklusen er lang. Mål innholdets påvirkning gjennom multi-touch attribution, ikke siste-klikk. Pipeline-påvirkning er en bedre KPI enn leads alene.' },
];

// ============================================================================
// GROUP 3: Lokal SEO
// ============================================================================

const GROUP_3: BenchmarkDocument[] = [
  { id: 'lokal-1', group: 'lokal-seo', isGold: true, content: 'Google Business Profile er den viktigste faktoren for lokale rangeringer. Bedrifter med komplett profil er 70% mer sannsynlige å tiltrekke besøk. Kritiske felt inkluderer primærkategori, åpningstider, beskrivelse med nøkkelord, og regelmessige Google Posts. For norske bedrifter anbefaler vi ukentlige innlegg og minst 20 anmeldelser med gjennomsnittlig 4.2+ stjerner.' },
  { id: 'lokal-2', group: 'lokal-seo', content: 'NAP-konsistens (Name, Address, Phone) på tvers av kataloger er avgjørende for lokal SEO. Finn.no, Gulesider, Proff.no og bedriftens eget nettsted må ha identisk informasjon. Inkonsistens forvirrer Google og svekker lokal rangering.' },
  { id: 'lokal-3', group: 'lokal-seo', content: 'Lokale søkeord inneholder ofte bynavn eller «nær meg»-fraser. «Tannlege Oslo sentrum» og «beste restaurant Trondheim» er typiske lokale søk. Optimaliser sidetitler og meta-beskrivelser med stedsnavn for å fange dette trafikken.' },
  { id: 'lokal-4', group: 'lokal-seo', content: 'Google Maps-rangeringer avhenger av tre faktorer: relevans, avstand og prominens. Du kan ikke påvirke avstand, men relevans (riktig kategori og nøkkelord) og prominens (anmeldelser, lenker, aktivitet) er kontrollerbare.' },
  { id: 'lokal-5', group: 'lokal-seo', content: 'Anmeldelser på Google er en topp-3 rangeringsfaktor for lokal SEO. Oppmuntre kunder til å legge igjen anmeldelser, og svar alltid på dem. Negative anmeldelser bør besvares profesjonelt innen 24 timer.' },
  { id: 'lokal-6', group: 'lokal-seo', content: 'Lokale landingssider for bedrifter med flere lokasjoner bør ha unikt innhold per lokasjon. Ikke bare bytt ut bynavn i en mal. Inkluder lokale referanser, kart, ansatte på den lokasjonen, og spesifikke tilbud.' },
  { id: 'lokal-7', group: 'lokal-seo', content: 'Lokal linkbygging handler om å få lenker fra lokale nyhetsmedier, sponsoravtaler, og lokale bedriftskataloger. En lenke fra Bergens Tidende er mer verdifull for en bergensbasert bedrift enn en lenke fra et internasjonalt nettsted.' },
  { id: 'lokal-8', group: 'lokal-seo', content: 'Schema markup for lokale bedrifter inkluderer LocalBusiness-schema med adresse, åpningstider, prisklasse og geo-koordinater. Dette hjelper Google med å forstå bedriftens lokasjon og tjenester.' },
  { id: 'lokal-9', group: 'lokal-seo', content: 'Voice search er spesielt relevant for lokale søk. 58% av forbrukere bruker voice search for å finne lokale bedrifter. Optimaliser for naturlig språk og spørsmålsbaserte søk som «Hvor er nærmeste apotek?».' },
  { id: 'lokal-10', group: 'lokal-seo', content: 'Google Local Pack viser tre bedrifter over organiske resultater for lokale søk. For å komme inn i Local Pack trenger du en optimalisert Google Business Profile, gode anmeldelser, og relevans for søkeordet.' },
];

// ============================================================================
// GROUP 4: Linkbygging
// ============================================================================

const GROUP_4: BenchmarkDocument[] = [
  { id: 'link-1', group: 'linkbygging', isGold: true, content: 'Digital PR er den mest skalerbare linkbyggingsmetoden i 2026. Ved å kombinere datasett, journalistisk vinkling og distribusjon til norske medier oppnår du lenker fra høy-autoritet domener. Vi kjørte 12 digital PR-kampanjer for norske kunder og fikk gjennomsnittlig 34 lenker per kampanje fra domener med DA 40+. Nøkkelen var originale undersøkelser med norsk-spesifikke data som journalister ikke fant andre steder.' },
  { id: 'link-2', group: 'linkbygging', content: 'Gjesteblogging er fortsatt effektivt, men kvalitetskravene har økt. Målrett mot nettsteder med Domain Authority over 30 i din bransje. Innholdet må tilføre reell verdi, ikke bare være en unnskyldning for en lenke.' },
  { id: 'link-3', group: 'linkbygging', content: 'Broken link building innebærer å finne døde lenker på relevante nettsteder og tilby ditt innhold som erstatning. Verktøy som Ahrefs og Screaming Frog identifiserer brutte lenker. Denne metoden har høy konverteringsrate fordi du løser et problem for nettstedseieren.' },
  { id: 'link-4', group: 'linkbygging', content: 'Ressurssider og linkrundskriv er enkle mål for linkbygging. Mange bransjeorganisasjoner og utdanningsinstitusjoner har sider med nyttige lenker. Lag innhold som naturlig hører hjemme i disse samlingene.' },
  { id: 'link-5', group: 'linkbygging', content: 'Statistikksider tiltrekker naturlig lenker fordi journalister og bloggere trenger kilder. Publiser årlige rapporter med norsk-spesifikke data, og oppdater dem regelmessig for å beholde lenkenes verdi.' },
  { id: 'link-6', group: 'linkbygging', content: 'Intern linkbygging er gratis og undervurdert. Lenke fra sterke sider til svake sider fordeler linkjuice internt. Bruk ankertext som inkluderer målsøkeord, men varier formuleringen naturlig.' },
  { id: 'link-7', group: 'linkbygging', content: 'Unaturlige lenker kan føre til Google-straff. Kjøpte lenker, PBN-lenker (private bloggnettverk), og automatiserte lenker bryter Googles retningslinjer. Fokuser på editorielle lenker som er tjent, ikke manipulert.' },
  { id: 'link-8', group: 'linkbygging', content: 'HARO (Help a Reporter Out) og lignende plattformer kobler deg med journalister som trenger ekspertkilder. Å bli sitert i nyhetsartikler gir høykvalitets lenker og merkevarebygging samtidig.' },
  { id: 'link-9', group: 'linkbygging', content: 'Lenkeanalyse med Ahrefs eller Majestic avslører konkurrentenes lenkeprofil. Identifiser domener som lenker til konkurrenter men ikke til deg. Disse er naturlige mål for din egen outreach.' },
  { id: 'link-10', group: 'linkbygging', content: 'Anchor text-distribusjon bør se naturlig ut. En sunn profil har en blanding av merkevarelenker (50-60%), generiske lenker (20-30%), og nøkkelordrike lenker (10-20%). Overoptimalisering av anchor text er et vanlig tegn på manipulering.' },
];

// ============================================================================
// GROUP 5: E-commerce SEO
// ============================================================================

const GROUP_5: BenchmarkDocument[] = [
  { id: 'ecom-1', group: 'ecommerce-seo', isGold: true, content: 'E-commerce SEO for norske nettbutikker krever fokus på produktsider og kategoristruktur. Våre analyser av 23 norske nettbutikker viser at kategoribaserte landingssider med over 800 ord, filtrering og intern lenking genererer 4x mer organisk trafikk enn tynne kategorisider. Produktbeskrivelser bør være unike, ikke kopiert fra leverandøren, og inkludere spesifikasjoner, bruksscenarier og FAQ.' },
  { id: 'ecom-2', group: 'ecommerce-seo', content: 'Faceted navigation skaper ofte duplisert innhold-problemer i nettbutikker. Fargefiltre, størrelsesfiltre og sortering genererer unike URLer som Google indekserer. Bruk kanoniske URLer, noindex på filterkombinasjoner, eller parameter-håndtering i GSC.' },
  { id: 'ecom-3', group: 'ecommerce-seo', content: 'Product schema markup med pris, tilgjengelighet, og vurderinger gir rich snippets i søkeresultatene. Norske nettbutikker bør bruke NOK som valuta og inkludere fraktkostnad i markup for best mulig visning.' },
  { id: 'ecom-4', group: 'ecommerce-seo', content: 'Sesongoptimalisering er kritisk for nettbutikker. Black Friday, jul, og sommersalg krever landing pages som er optimalisert måneder i forveien. Hold disse URLene permanente og oppdater innholdet sesongmessig.' },
  { id: 'ecom-5', group: 'ecommerce-seo', content: 'Produktanmeldelser på egne sider forbedrer SEO og konverteringsrate. User-generated content tilfører unikt innhold og long-tail nøkkelord som du aldri ville skrevet selv.' },
  { id: 'ecom-6', group: 'ecommerce-seo', content: 'Utsolgte produkter bør ikke fjernes eller 404-es. Behold siden med en melding om at produktet er utsolgt, og lenk til lignende produkter. Alternativt, 301-redirect til erstatningsproduktet.' },
  { id: 'ecom-7', group: 'ecommerce-seo', content: 'Hastighet er ekstra kritisk for nettbutikker. Hvert sekund ekstra lastetid reduserer konverteringen med 7%. Bildoptimalisering, lazy loading, og effektiv caching er de viktigste tiltakene.' },
  { id: 'ecom-8', group: 'ecommerce-seo', content: 'Internasjonale nettbutikker som selger til flere nordiske land trenger hreflang-implementering. Norsk (nb), svensk (sv), dansk (da) og finsk (fi) produktsider må lenke til hverandre korrekt.' },
  { id: 'ecom-9', group: 'ecommerce-seo', content: 'Content marketing for nettbutikker handler om å lage kjøpsguider, sammenligninger, og bruksanvisninger. En guide om «Slik velger du riktig løpesko» driver trafikk til løpesko-kategorien.' },
  { id: 'ecom-10', group: 'ecommerce-seo', content: 'Checkout-optimalisering påvirker ikke SEO direkte, men reduserer frafall. Gjestekjøp, flere betalingsmetoder (Vipps, Klarna, kort), og klar fraktinformasjon øker konverteringsraten.' },
];

// ============================================================================
// GROUP 6: Schema Markup
// ============================================================================

const GROUP_6: BenchmarkDocument[] = [
  { id: 'schema-1', group: 'schema-markup', isGold: true, content: 'FAQ-schema i JSON-LD format gir utvidet visning i søkeresultatene og øker klikkraten med 20-30%. For norske nettsider bør FAQ-spørsmålene matche faktiske søk fra Google Search Console. Implementer FAQ-schema på sider som allerede rangerer på side 1 for maksimal effekt. Våre tester på 15 norske nettsteder viste at FAQ-schema økte CTR fra 3.2% til 4.8% gjennomsnittlig, med størst effekt på informational queries.' },
  { id: 'schema-2', group: 'schema-markup', content: 'HowTo-schema viser stegvise instruksjoner direkte i søkeresultatene. Perfekt for oppskrifter, DIY-guider og tekniske veiledninger. Hvert steg bør ha en tydelig beskrivelse og valgfritt bilde.' },
  { id: 'schema-3', group: 'schema-markup', content: 'Article-schema forteller Google at innholdet er en nyhet, bloggpost eller forskningsartikkel. Inkluder forfatter, publiseringsdato, og modifiseringsdato. Forfatter-informasjon bør lenke til en forfatterside med bio.' },
  { id: 'schema-4', group: 'schema-markup', content: 'Organization-schema på forsiden etablerer din merkevareidentitet. Inkluder logo, kontaktinformasjon, sosiale profiler, og beskrivelse. Dette mater Googles Knowledge Panel.' },
  { id: 'schema-5', group: 'schema-markup', content: 'BreadcrumbList-schema gir brødsmulestier i søkeresultatene. Dette forbedrer brukerforståelsen av sidestrukturen og øker klikkraten sammenlignet med rene URLer.' },
  { id: 'schema-6', group: 'schema-markup', content: 'Product-schema inkluderer pris, tilgjengelighet, merkevare, og vurderinger. For norske nettsteder, bruk «NOK» som priceCurrency og inkluder shippingDetails for å vise fraktkostnad i søkeresultater.' },
  { id: 'schema-7', group: 'schema-markup', content: 'Event-schema er relevant for arrangementer, konferanser og webinarer. Inkluder dato, sted, pris og tilgjengelighet. Google viser event-markup i egne event-paneler i søkeresultatene.' },
  { id: 'schema-8', group: 'schema-markup', content: 'VideoObject-schema forteller Google om videoinnhold på siden. Inkluder thumbnail, varighet, beskrivelse og uploadDate. Video-schema kan gi video-thumbnails i søkeresultatene.' },
  { id: 'schema-9', group: 'schema-markup', content: 'Schema-validering bør gjøres med Googles Rich Results Test og Schema.org Validator. Vanlige feil inkluderer manglende obligatoriske felt, feil datoformat, og ugyldig JSON-LD-syntaks.' },
  { id: 'schema-10', group: 'schema-markup', content: 'Nested schema (schema-in-schema) lar deg koble relaterte entiteter. En Article med forfatter som Person med tilknytning til Organization skaper en rik kunnskapsgraf som Google kan bruke.' },
];

// ============================================================================
// GROUP 7: AI-søkemotorer / AEO
// ============================================================================

const GROUP_7: BenchmarkDocument[] = [
  { id: 'aeo-1', group: 'aeo', isGold: true, content: 'AI-søkemotorer som Perplexity, ChatGPT og Google AI Overviews siterer kilder basert på retrieval-kvalitet, ikke tradisjonelle rangeringsfaktorer. Våre tester med 340 søk på tvers av fire AI-plattformer viser at innhold med klare definisjoner i første avsnitt, konkrete tall, og FAQ-seksjoner siteres 3.7x oftere enn generiske artikler om samme emne. Retrieval-algoritmene favoriserer presise svar fremfor brede oversikter.' },
  { id: 'aeo-2', group: 'aeo', content: 'Perplexity bruker RAG (Retrieval-Augmented Generation) og siterer typisk 5-8 kilder per svar. For å bli sitert må innholdet ditt være indeksert, ha høy relevans for søket, og inneholde unike fakta som ikke finnes andre steder.' },
  { id: 'aeo-3', group: 'aeo', content: 'Google AI Overviews vises for omtrent 10% av søk og trekker informasjon fra topp-10 organiske resultater. Å rangere på side 1 er derfor en forutsetning for å bli inkludert i AI Overviews.' },
  { id: 'aeo-4', group: 'aeo', content: 'ChatGPT med browsing-funksjon bruker Bing-indeksen for å finne kilder. Innhold som rangerer godt i Bing har høyere sannsynlighet for å bli sitert av ChatGPT.' },
  { id: 'aeo-5', group: 'aeo', content: 'AEO-strategi handler om å gjøre innholdet ditt maskinlesbart og siterbart. Strukturert data, klare overskrifter som matcher spørsmål, og konsise svar i første avsnitt er grunnpilarene.' },
  { id: 'aeo-6', group: 'aeo', content: 'AI-crawlere (GPTBot, PerplexityBot, Google-Extended) må ha tilgang til innholdet ditt. Sjekk robots.txt og sørg for at disse botene ikke er blokkert. En llms.txt-fil kan gi AI-crawlere ekstra kontekst.' },
  { id: 'aeo-7', group: 'aeo', content: 'Retrieval-kvalitet bestemmes av embedding-likhet mellom søk og dokument. Instruction prefix (som «search_query: ») på søke-embeddings forbedrer recall med over 33% ifølge Hornet.dev sin forskning på 100 millioner dokumenter.' },
  { id: 'aeo-8', group: 'aeo', content: 'Corpus noise oppstår når tynne, vage dokumenter forurenser søkeindeksen. Å fjerne de 10% dårligste dokumentene forbedrer retrieval mer enn å doble korpusets størrelse. Innholdsaudits er derfor kritisk for AEO.' },
  { id: 'aeo-9', group: 'aeo', content: 'AI-synlighet kan måles ved å søke på viktige nøkkelord i Perplexity, ChatGPT og Google AI Overviews, og sjekke om din side siteres. Systematisk måling over tid avslører trender og muligheter.' },
  { id: 'aeo-10', group: 'aeo', content: 'Kontekstvindu-forurensning (distractor-effekten) skjer når irrelevante dokumenter hentes inn sammen med relevante. To halvrelevante artikler som peker i ulike retninger forvirrer modellen og gir et utvannet svar.' },
];

// ============================================================================
// GROUP 8: Nøkkelordanalyse
// ============================================================================

const GROUP_8: BenchmarkDocument[] = [
  { id: 'nokkel-1', group: 'nokkelord', isGold: true, content: 'Søkeintent-klassifisering er grunnlaget for effektiv nøkkelordstrategi. Vi kategoriserer i fire typer: informational (lære), commercial (sammenligne), transactional (kjøpe), og navigational (finne). Hvert intent krever ulikt innholdsformat. Vår analyse av 2300 norske søkeord viser at 62% er informational, 21% commercial, 12% transactional og 5% navigational. De fleste norske bedrifter overinvesterer i transactional innhold og ignorerer informational, som er toppen av trakten.' },
  { id: 'nokkel-2', group: 'nokkelord', content: 'Long-tail nøkkelord har lavere volum men høyere konverteringsrate. «Billige løpesko» konverterer dårligere enn «Nike Air Zoom Pegasus 40 dame str 39 pris». Jo mer spesifikt søket, desto nærmere kjøpsbeslutningen.' },
  { id: 'nokkel-3', group: 'nokkelord', content: 'Nøkkelordklynger (topic clusters) grupperer relaterte søkeord rundt et pilartema. En pillarside om «SEO-guide» lenker til klyngesider om teknisk SEO, innholds-SEO, linkbygging osv. Denne strukturen bygger tematisk autoritet.' },
  { id: 'nokkel-4', group: 'nokkelord', content: 'Søkevolumet i Norge er lavt sammenlignet med engelskspråklige markeder. Et nøkkelord med 500 månedlige søk i Norge kan ha 50 000 i USA. Norske SEO-strateger må justere sine forventninger og fokusere på nisje-dominans.' },
  { id: 'nokkel-5', group: 'nokkelord', content: 'Nøkkelord-kannibalisering oppstår når flere sider på samme domene konkurrerer om det samme søkeordet. Google vet ikke hvilken side den skal rangere, og begge taper. Identifiser og konsolider kannibaliserte sider.' },
  { id: 'nokkel-6', group: 'nokkelord', content: 'Google Trends viser sesongvariasjoner og langtidstrender for søkeord. «Julegave-ideer» topper i november, «sommerferie» i april. Planlegg innholdsproduksjon 2-3 måneder før sesongtoppen.' },
  { id: 'nokkel-7', group: 'nokkelord', content: 'Konkurrentanalyse av nøkkelord avslører gaps i din egen strategi. Verktøy som Ahrefs Content Gap viser søkeord konkurrentene rangerer for, men ikke du. Disse er lavthengende frukter.' },
  { id: 'nokkel-8', group: 'nokkelord', content: 'People Also Ask (PAA) i Google er en gullgruve for innholdsideer. Disse spørsmålene representerer reelle brukerintentsger og kan brukes som H2-overskrifter i artiklene dine.' },
  { id: 'nokkel-9', group: 'nokkelord', content: 'Nøkkelord-vanskelighetsgrad (Keyword Difficulty) estimerer hvor vanskelig det er å rangere for et søkeord. Nye nettsteder bør starte med KD under 30 og bygge autoritet gradvis. Å målrette KD 80+ uten en sterk lenkeprofil er bortkastet.' },
  { id: 'nokkel-10', group: 'nokkelord', content: 'SERP-analyse er viktigere enn søkevolum alene. Sjekk hva som rangerer for et nøkkelord: Er det bare store merkevarer? Er det feature snippets? Videoer? Lokale resultater? SERP-landskapet forteller deg om du realistisk kan rangere.' },
];

// ============================================================================
// GROUP 9: Konverteringsoptimalisering (CRO)
// ============================================================================

const GROUP_9: BenchmarkDocument[] = [
  { id: 'cro-1', group: 'cro', isGold: true, content: 'Landingsside-optimalisering for norske B2B-bedrifter følger andre regler enn B2C. Vår A/B-testing av 31 norske landingssider viser at sosiale bevis (kundelogoer + sitater) øker konverteringsraten med 23%, mens fjerning av navigasjonsmenyen øker den med 18%. Den mest effektive kombinasjonen er: ett tydelig verdiforslag over folden, tre kundelogoer, og én CTA-knapp. Norske brukere reagerer sterkere på nøkterne tall enn på superlativene vanlige i amerikansk markedsføring.' },
  { id: 'cro-2', group: 'cro', content: 'A/B-testing krever tilstrekkelig trafikkvolum for statistisk signifikans. For norske nettsteder med 1000-5000 besøkende per måned tar en A/B-test typisk 4-6 uker for å gi pålitelige resultater.' },
  { id: 'cro-3', group: 'cro', content: 'CTA-knapper med handlingsorientert tekst konverterer bedre enn generiske «Send inn» eller «Klikk her». «Få gratis analyse» konverterer 2x bedre enn «Kontakt oss» fordi den kommuniserer en spesifikk verdi.' },
  { id: 'cro-4', group: 'cro', content: 'Formularoptimalisering handler om å minimere friksjon. Hvert ekstra felt reduserer utfyllingsraten med 7%. For B2B-leads er navn, e-post og bedrift tilstrekkelig i toppen av trakten.' },
  { id: 'cro-5', group: 'cro', content: 'Heatmap-analyse med verktøy som Hotjar viser hvor brukerne klikker, scroller og stopper. Vanlige funn inkluderer at viktig innhold er under folden og at CTA-knapper er for langt ned på siden.' },
  { id: 'cro-6', group: 'cro', content: 'Exit-intent popups fanger besøkende som er i ferd med å forlate siden. Et tilbud om gratis ressurs (guide, sjekkliste, webinar) konverterer 3-5% av besøkende som ellers ville forlatt uten å konvertere.' },
  { id: 'cro-7', group: 'cro', content: 'Prissideoptimalisering er kritisk for SaaS-bedrifter. Tre prispakker er standard, med den midterste fremhevet som «mest populær». Inkluder en «per bruker per måned»-pris og årlig rabatt.' },
  { id: 'cro-8', group: 'cro', content: 'Mobilkonvertering er typisk 50% lavere enn desktop for norske nettsteder. Mobil-spesifikk optimalisering som forenklede skjemaer, click-to-call-knapper og komprimerte sidedesign tetter gapet.' },
  { id: 'cro-9', group: 'cro', content: 'Personalisering basert på brukerens kilde (Google, LinkedIn, direkte) kan øke konverteringen med 20-30%. En besøkende fra en fagartikkel ser annet innhold enn en fra en annonse.' },
  { id: 'cro-10', group: 'cro', content: 'Tillitssignaler som SSL-sertifikat, betalingsikoner, personvernerklæring og kontaktinformasjon i footer øker konverteringsraten, spesielt for førstegangsbesøkende.' },
];

// ============================================================================
// GROUP 10: Internasjonalt SEO
// ============================================================================

const GROUP_10: BenchmarkDocument[] = [
  { id: 'intl-1', group: 'internasjonalt-seo', isGold: true, content: 'Hreflang-implementering for nordiske nettsteder krever presisjon. Vanlige feil inkluderer manglende selvhenvisende hreflang, asymmetriske lenker (A peker til B, men B peker ikke tilbake til A), og feil språkkoder. Norsk skal være «nb» (bokmål) eller «nn» (nynorsk), ikke «no». Vi reviderte 18 nordiske flerspråklige nettsteder og fant hreflang-feil på 14 av dem. Feilene førte til at Google indekserte feil språkversjon for 23% av søkeord.' },
  { id: 'intl-2', group: 'internasjonalt-seo', content: 'Domenestruktur for nordiske markeder har tre alternativer: ccTLDs (.no, .se, .dk), subdomenner (no.example.com), eller undermapper (example.com/no/). Undermapper er enklest å vedlikeholde og konsoliderer domenets autoritet.' },
  { id: 'intl-3', group: 'internasjonalt-seo', content: 'Maskinoversatte sider rangerer dårlig fordi Google gjenkjenner mønstrene. Profesjonell oversettelse eller lokalisering av nøkkelsider er nødvendig for seriøs internasjonal SEO.' },
  { id: 'intl-4', group: 'internasjonalt-seo', content: 'Nordiske språk er nært beslektede, men forskjellene er viktige for SEO. «Søkemotor» (norsk), «sökmotor» (svensk) og «søgemaskine» (dansk) er ulike nøkkelord med ulike søkevolum.' },
  { id: 'intl-5', group: 'internasjonalt-seo', content: 'Google Search Console bør settes opp separat for hvert land/språk-segment. Bruk property sets eller separate properties for å overvåke ytelse per marked.' },
  { id: 'intl-6', group: 'internasjonalt-seo', content: 'Lokale backlinks fra landsspesifikke domener styrker geotargeting. En lenke fra .se-domene signaliserer relevans for Sverige. Bygg lenkeprofiler separat for hvert målmarked.' },
  { id: 'intl-7', group: 'internasjonalt-seo', content: 'Valuta og måleenheter bør tilpasses per marked. Norske brukere forventer NOK-priser, svenske forventer SEK. Vis lokale priser uten valutakonvertering i parentes.' },
  { id: 'intl-8', group: 'internasjonalt-seo', content: 'Innholdslokalsiering er mer enn oversettelse. Norske referanser, eksempler og kulturelle kontekster må tilpasses for svensk og dansk publikum. En casestudie om Rema 1000 er irrelevant i Danmark.' },
  { id: 'intl-9', group: 'internasjonalt-seo', content: 'Finsk SEO er vesentlig annerledes fra skandinavisk. Finsk er ikke et germansk språk, søkemønstrene er ulike, og Google Finland har andre SERP-funksjoner. Behandle det finske markedet separat.' },
  { id: 'intl-10', group: 'internasjonalt-seo', content: 'Global site tags og hreflang i HTTP-headers er et alternativ til HTML-implementering. For store nettsteder med tusenvis av sider kan XML-sitemap-basert hreflang være enklere å vedlikeholde.' },
];

// ============================================================================
// GROUP 11: Innholdsstrategi
// ============================================================================

const GROUP_11: BenchmarkDocument[] = [
  { id: 'strategi-1', group: 'innholdsstrategi', isGold: true, content: 'Content audit er det viktigste første steget i en innholdsstrategi. Ved å kartlegge alt eksisterende innhold, identifisere tynne sider, og konsolidere overlappende artikler forbedrer du hele nettstedets SEO-ytelse. Vår audit av 8 norske bedriftssider avdekket at gjennomsnittlig 34% av sidene hadde under 300 ord, 18% hadde duplisert innhold mot andre sider, og 12% hadde null organisk trafikk de siste 12 månedene. Å slette eller konsolidere disse sidene økte organisk trafikk med 22% innen 3 måneder.' },
  { id: 'strategi-2', group: 'innholdsstrategi', content: 'Redaksjonell kalender sørger for konsistent publisering. For B2B anbefaler vi 2-4 bloggposter per måned, med en blanding av eviggrønt innhold (70%) og aktualitetsinnhold (30%).' },
  { id: 'strategi-3', group: 'innholdsstrategi', content: 'Topic clusters bygger tematisk autoritet ved å organisere innhold rundt pilarsider. En pillarside dekker et bredt emne, mens klyngesider går dypt på delemner og lenker tilbake til pillarsiden.' },
  { id: 'strategi-4', group: 'innholdsstrategi', content: 'Innholdsoppdatering av eksisterende artikler gir ofte bedre ROI enn å skrive nytt. Oppdater statistikk, legg til nye seksjoner, og forbedre strukturen. Google belønner friskt innhold med bedre rangeringer.' },
  { id: 'strategi-5', group: 'innholdsstrategi', content: 'Content repurposing maksimerer verdien av hvert innholdsstykke. En grundig bloggpost kan bli en podcast-episode, et LinkedIn-innlegg, en infografikk, og en e-postsekvens.' },
  { id: 'strategi-6', group: 'innholdsstrategi', content: 'Skyscraper-teknikken innebærer å finne populært innhold i din bransje, lage en bedre versjon, og promotere den. «Bedre» betyr mer oppdatert, mer grundig, bedre designet, eller med bedre data.' },
  { id: 'strategi-7', group: 'innholdsstrategi', content: 'User intent mapping kobler nøkkelord til faser i kjøpsreisen. Awareness-fase trenger utdanningsinnhold, consideration-fase trenger sammenligninger, og decision-fase trenger produktsider og testimonials.' },
  { id: 'strategi-8', group: 'innholdsstrategi', content: 'Content gap-analyse avslører emner konkurrentene dekker som du ikke gjør. Bruk Ahrefs Content Gap eller manuell SERP-analyse for å identifisere muligheter.' },
  { id: 'strategi-9', group: 'innholdsstrategi', content: 'E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness) er Googles kvalitetsvurdering. Vis forfatterens kompetanse, sitert forskning, og transparent metodikk. YMYL-sider (helse, finans, juss) har strengere krav.' },
  { id: 'strategi-10', group: 'innholdsstrategi', content: 'Innholdslengde er ikke en rangeringsfaktor i seg selv, men grundig innhold dekker flere sub-emner og tiltrekker flere lenker. For norske B2B-bloggposter er 1500-2500 ord sweet spot basert på våre analyser.' },
];

// ============================================================================
// GROUP 12: SEO-analyse og rapportering
// ============================================================================

const GROUP_12: BenchmarkDocument[] = [
  { id: 'analyse-1', group: 'seo-analyse', isGold: true, content: 'Google Search Console er den viktigste gratisverktøyet for SEO-analyse. Performance-rapporten viser klikk, visninger, CTR og gjennomsnittlig posisjon per søkeord. For norske nettsteder anbefaler vi ukentlig gjennomgang av topp-50 søkeord, identifisering av keywords med høye visninger men lav CTR (titteloptimalisering-kandidater), og overvåking av posisjonsforskyving. Sider som faller fra posisjon 5-10 til 11-20 bør prioriteres for oppdatering.' },
  { id: 'analyse-2', group: 'seo-analyse', content: 'GA4 event-basert tracking krever annerledes oppsett enn Universal Analytics. Spor konverteringshendelser (skjemainnsending, filnedlasting, chatstart), ikke bare sidevisninger. For B2B er «engaged sessions» en bedre metrikk enn «sessions».' },
  { id: 'analyse-3', group: 'seo-analyse', content: 'SEO-rapportering bør fokusere på business KPIer, ikke vanity metrics. Organisk trafikk til konverteringssider, antall leads fra organisk, og organisk andel av total trafikk er viktigere enn total organisk trafikk.' },
  { id: 'analyse-4', group: 'seo-analyse', content: 'Rank tracking med verktøy som Ahrefs, SEMrush eller Accuranker gir daglig oversikt over rangeringsendringer. For norske søkeord, bruk .no-versjon av Google og spesifiser geo-lokasjon for nøyaktige resultater.' },
  { id: 'analyse-5', group: 'seo-analyse', content: 'Teknisk SEO-audit bør gjennomføres kvartalsvis. Screaming Frog crawler avdekker broken links, redirect-kjeder, manglende meta-tagger, og duplisert innhold. Prioriter funn etter potensielt trafikk-impact.' },
  { id: 'analyse-6', group: 'seo-analyse', content: 'Konverteringsattribusjon for organisk trafikk er utfordrende i GA4. Bruk UTM-parameters for kampanjesporing og sett opp custom segments for å isolere organisk trafikk til spesifikke sidegrupper.' },
  { id: 'analyse-7', group: 'seo-analyse', content: 'Core Web Vitals-rapport i Google Search Console viser sider som trenger forbedring. Fiks «Poor»-sider først, deretter «Needs Improvement». Fokuser på LCP og CLS som har størst effekt.' },
  { id: 'analyse-8', group: 'seo-analyse', content: 'Konkurrentbenchmarking med domenesammenligningsverktøy gir kontekst til egne tall. Sammenlign organisk synlighet, linkprofil og innholdsomfang mot 3-5 direkte konkurrenter.' },
  { id: 'analyse-9', group: 'seo-analyse', content: 'ROI-beregning for SEO bør inkludere den langsiktige verdien av organisk trafikk. En side som rangerer godt genererer trafikk i årevis uten løpende kostnad, ulikt betalt annonsering.' },
  { id: 'analyse-10', group: 'seo-analyse', content: 'Dashboards i Looker Studio (tidligere Data Studio) kobler Google Search Console, GA4, og Ahrefs-data i én visuell rapport. Automatiser ukentlige rapporter til kunder eller ledelsen.' },
];

// ============================================================================
// COMBINED CORPUS
// ============================================================================

export const CORPUS: BenchmarkDocument[] = [
  ...GROUP_1, ...GROUP_2, ...GROUP_3, ...GROUP_4,
  ...GROUP_5, ...GROUP_6, ...GROUP_7, ...GROUP_8,
  ...GROUP_9, ...GROUP_10, ...GROUP_11, ...GROUP_12,
];

// ============================================================================
// QUERIES WITH GROUND TRUTH (120 queries, 10 per group, varying difficulty)
// ============================================================================

export const QUERIES: BenchmarkQuery[] = [
  // ---- Group 1: Teknisk SEO (10 queries) ----
  { id: 'q1', query: 'Hva er Core Web Vitals og hva bør verdiene ligge på?', expectedDocId: 'tech-1', group: 'teknisk-seo', difficulty: 'easy' },
  { id: 'q2', query: 'Hvordan påvirker JavaScript-rendering SEO-rangeringer?', expectedDocId: 'tech-3', group: 'teknisk-seo', difficulty: 'medium' },
  { id: 'q3', query: 'Hva er crawl-budsjett og hvordan optimaliserer jeg det?', expectedDocId: 'tech-2', group: 'teknisk-seo', difficulty: 'easy' },
  { id: 'q4', query: 'Hvordan setter jeg opp XML-sitemaps for et stort nettsted?', expectedDocId: 'tech-4', group: 'teknisk-seo', difficulty: 'easy' },
  { id: 'q5', query: 'Hvilke feil er vanligst ved migrering til HTTPS?', expectedDocId: 'tech-5', group: 'teknisk-seo', difficulty: 'medium' },
  { id: 'q6', query: 'Hvilke typer JSON-LD bør jeg implementere?', expectedDocId: 'tech-6', group: 'teknisk-seo', difficulty: 'hard' },
  { id: 'q7', query: 'Hva er kravene for mobiloptimalisering etter mobile-first indexering?', expectedDocId: 'tech-7', group: 'teknisk-seo', difficulty: 'medium' },
  { id: 'q8', query: 'Hvordan bruker jeg kanoniske URLer for å unngå duplikatinnhold?', expectedDocId: 'tech-8', group: 'teknisk-seo', difficulty: 'easy' },
  { id: 'q9', query: 'Hva er optimal intern lenkestruktur for SEO?', expectedDocId: 'tech-9', group: 'teknisk-seo', difficulty: 'medium' },
  { id: 'q10', query: 'Hvordan måler jeg effekten av sidehastighet på konvertering?', expectedDocId: 'tech-10', group: 'teknisk-seo', difficulty: 'hard' },

  // ---- Group 2: B2B Innhold (10 queries) ----
  { id: 'q11', query: 'Hva er den mest effektive innholdsstrategien for B2B-markedsføring i Norge?', expectedDocId: 'b2b-1', group: 'b2b-innhold', difficulty: 'hard' },
  { id: 'q12', query: 'Hvorfor er casestudier viktige i B2B?', expectedDocId: 'b2b-3', group: 'b2b-innhold', difficulty: 'easy' },
  { id: 'q13', query: 'Hva er account-based marketing og hvordan fungerer det i Norden?', expectedDocId: 'b2b-2', group: 'b2b-innhold', difficulty: 'easy' },
  { id: 'q14', query: 'Hva er normal åpningsrate for B2B-nyhetsbrev i Norge?', expectedDocId: 'b2b-4', group: 'b2b-innhold', difficulty: 'medium' },
  { id: 'q15', query: 'Hvordan bygger jeg thought leadership gjennom innhold?', expectedDocId: 'b2b-5', group: 'b2b-innhold', difficulty: 'medium' },
  { id: 'q16', query: 'Hvordan distribuerer jeg B2B-innhold effektivt?', expectedDocId: 'b2b-6', group: 'b2b-innhold', difficulty: 'medium' },
  { id: 'q17', query: 'Hva er lead scoring i marketing automation?', expectedDocId: 'b2b-7', group: 'b2b-innhold', difficulty: 'easy' },
  { id: 'q18', query: 'Fungerer videomarkedsføring i B2B-segmentet?', expectedDocId: 'b2b-8', group: 'b2b-innhold', difficulty: 'medium' },
  { id: 'q19', query: 'Hvor mye research gjør B2B-kjøpere før de tar kontakt?', expectedDocId: 'b2b-9', group: 'b2b-innhold', difficulty: 'hard' },
  { id: 'q20', query: 'Hvordan beregner jeg ROI på innholdsmarkedsføring i B2B?', expectedDocId: 'b2b-10', group: 'b2b-innhold', difficulty: 'hard' },

  // ---- Group 3: Lokal SEO (10 queries) ----
  { id: 'q21', query: 'Hvordan optimaliserer jeg Google Business Profile for bedre lokal rangering?', expectedDocId: 'lokal-1', group: 'lokal-seo', difficulty: 'medium' },
  { id: 'q22', query: 'Hva er NAP-konsistens og hvorfor er det viktig?', expectedDocId: 'lokal-2', group: 'lokal-seo', difficulty: 'easy' },
  { id: 'q23', query: 'Hvilke søkeord bruker folk i lokale søk i Norge?', expectedDocId: 'lokal-3', group: 'lokal-seo', difficulty: 'medium' },
  { id: 'q24', query: 'Hva bestemmer rangeringen i Google Maps?', expectedDocId: 'lokal-4', group: 'lokal-seo', difficulty: 'easy' },
  { id: 'q25', query: 'Hvor viktig er kundeanmeldelser for lokal SEO?', expectedDocId: 'lokal-5', group: 'lokal-seo', difficulty: 'easy' },
  { id: 'q26', query: 'Hvordan lager jeg lokale landingssider for flere lokasjoner?', expectedDocId: 'lokal-6', group: 'lokal-seo', difficulty: 'medium' },
  { id: 'q27', query: 'Hvordan bygger jeg lokale lenker i Norge?', expectedDocId: 'lokal-7', group: 'lokal-seo', difficulty: 'hard' },
  { id: 'q28', query: 'Hvilken schema markup trenger en lokal bedrift?', expectedDocId: 'lokal-8', group: 'lokal-seo', difficulty: 'medium' },
  { id: 'q29', query: 'Er voice search viktig for lokale bedrifter?', expectedDocId: 'lokal-9', group: 'lokal-seo', difficulty: 'easy' },
  { id: 'q30', query: 'Hvordan kommer jeg inn i Google Local Pack?', expectedDocId: 'lokal-10', group: 'lokal-seo', difficulty: 'medium' },

  // ---- Group 4: Linkbygging (10 queries) ----
  { id: 'q31', query: 'Hvilken linkbyggingsmetode gir flest høykvalitets lenker?', expectedDocId: 'link-1', group: 'linkbygging', difficulty: 'hard' },
  { id: 'q32', query: 'Hva er broken link building og hvordan fungerer det?', expectedDocId: 'link-3', group: 'linkbygging', difficulty: 'easy' },
  { id: 'q33', query: 'Er gjesteblogging fortsatt effektivt for SEO?', expectedDocId: 'link-2', group: 'linkbygging', difficulty: 'easy' },
  { id: 'q34', query: 'Hvor finner jeg ressurssider som godtar lenker?', expectedDocId: 'link-4', group: 'linkbygging', difficulty: 'medium' },
  { id: 'q35', query: 'Hvilken type innhold tiltrekker naturlige lenker?', expectedDocId: 'link-5', group: 'linkbygging', difficulty: 'hard' },
  { id: 'q36', query: 'Hvordan fordeler jeg linkjuice internt på nettstedet?', expectedDocId: 'link-6', group: 'linkbygging', difficulty: 'medium' },
  { id: 'q37', query: 'Hva skjer hvis Google oppdager kjøpte lenker?', expectedDocId: 'link-7', group: 'linkbygging', difficulty: 'easy' },
  { id: 'q38', query: 'Hva er HARO og hvordan bruker jeg det for linkbygging?', expectedDocId: 'link-8', group: 'linkbygging', difficulty: 'easy' },
  { id: 'q39', query: 'Hvordan analyserer jeg konkurrentenes lenkeprofil?', expectedDocId: 'link-9', group: 'linkbygging', difficulty: 'medium' },
  { id: 'q40', query: 'Hva er sunn anchor text-distribusjon?', expectedDocId: 'link-10', group: 'linkbygging', difficulty: 'medium' },

  // ---- Group 5: E-commerce (10 queries) ----
  { id: 'q41', query: 'Hvordan forbedrer jeg SEO for en norsk nettbutikk?', expectedDocId: 'ecom-1', group: 'ecommerce-seo', difficulty: 'hard' },
  { id: 'q42', query: 'Hva gjør jeg med utsolgte produktsider?', expectedDocId: 'ecom-6', group: 'ecommerce-seo', difficulty: 'easy' },
  { id: 'q43', query: 'Hvordan unngår jeg duplisert innhold fra filtreringsnavigasjon?', expectedDocId: 'ecom-2', group: 'ecommerce-seo', difficulty: 'medium' },
  { id: 'q44', query: 'Hva er riktig Product schema for norske nettbutikker?', expectedDocId: 'ecom-3', group: 'ecommerce-seo', difficulty: 'easy' },
  { id: 'q45', query: 'Hvordan forbereder jeg nettbutikken for Black Friday SEO?', expectedDocId: 'ecom-4', group: 'ecommerce-seo', difficulty: 'medium' },
  { id: 'q46', query: 'Hjelper produktanmeldelser fra kunder med SEO?', expectedDocId: 'ecom-5', group: 'ecommerce-seo', difficulty: 'easy' },
  { id: 'q47', query: 'Hvor mye påvirker lastetid konverteringsraten i nettbutikker?', expectedDocId: 'ecom-7', group: 'ecommerce-seo', difficulty: 'medium' },
  { id: 'q48', query: 'Trenger jeg hreflang for en nettbutikk som selger i hele Norden?', expectedDocId: 'ecom-8', group: 'ecommerce-seo', difficulty: 'medium' },
  { id: 'q49', query: 'Hva slags innhold bør en nettbutikk produsere for SEO?', expectedDocId: 'ecom-9', group: 'ecommerce-seo', difficulty: 'hard' },
  { id: 'q50', query: 'Hvordan reduserer jeg frafallet i checkout?', expectedDocId: 'ecom-10', group: 'ecommerce-seo', difficulty: 'easy' },

  // ---- Group 6: Schema Markup (10 queries) ----
  { id: 'q51', query: 'Hvordan implementerer jeg FAQ-schema for bedre CTR?', expectedDocId: 'schema-1', group: 'schema-markup', difficulty: 'medium' },
  { id: 'q52', query: 'Hva er HowTo-schema og når bør jeg bruke det?', expectedDocId: 'schema-2', group: 'schema-markup', difficulty: 'easy' },
  { id: 'q53', query: 'Hvilken structured data trenger blogginnlegg?', expectedDocId: 'schema-3', group: 'schema-markup', difficulty: 'easy' },
  { id: 'q54', query: 'Hva bør Organization-schema inneholde?', expectedDocId: 'schema-4', group: 'schema-markup', difficulty: 'easy' },
  { id: 'q55', query: 'Gir BreadcrumbList-schema bedre visning i Google?', expectedDocId: 'schema-5', group: 'schema-markup', difficulty: 'easy' },
  { id: 'q56', query: 'Hvordan setter jeg opp Product-schema med norske kroner?', expectedDocId: 'schema-6', group: 'schema-markup', difficulty: 'medium' },
  { id: 'q57', query: 'Finnes det schema for arrangementer og konferanser?', expectedDocId: 'schema-7', group: 'schema-markup', difficulty: 'easy' },
  { id: 'q58', query: 'Hvordan markerer jeg videoinnhold med structured data?', expectedDocId: 'schema-8', group: 'schema-markup', difficulty: 'medium' },
  { id: 'q59', query: 'Hvilke verktøy bruker jeg for å validere schema-markup?', expectedDocId: 'schema-9', group: 'schema-markup', difficulty: 'medium' },
  { id: 'q60', query: 'Hva er nested schema og hvordan kobler jeg entiteter?', expectedDocId: 'schema-10', group: 'schema-markup', difficulty: 'hard' },

  // ---- Group 7: AEO / AI-søkemotorer (10 queries) ----
  { id: 'q61', query: 'Hvordan gjør jeg innholdet mitt siterbart for AI-søkemotorer?', expectedDocId: 'aeo-1', group: 'aeo', difficulty: 'hard' },
  { id: 'q62', query: 'Hva er retrieval-kvalitet og hvorfor påvirker det AI-svar?', expectedDocId: 'aeo-7', group: 'aeo', difficulty: 'medium' },
  { id: 'q63', query: 'Hvor mange kilder siterer Perplexity vanligvis per svar?', expectedDocId: 'aeo-2', group: 'aeo', difficulty: 'medium' },
  { id: 'q64', query: 'Vises mitt innhold i Google AI Overviews?', expectedDocId: 'aeo-3', group: 'aeo', difficulty: 'medium' },
  { id: 'q65', query: 'Hvilken søkeindeks bruker ChatGPT for å finne kilder?', expectedDocId: 'aeo-4', group: 'aeo', difficulty: 'easy' },
  { id: 'q66', query: 'Hva er grunnpilarene i en AEO-strategi?', expectedDocId: 'aeo-5', group: 'aeo', difficulty: 'hard' },
  { id: 'q67', query: 'Må jeg gi AI-crawlere tilgang i robots.txt?', expectedDocId: 'aeo-6', group: 'aeo', difficulty: 'easy' },
  { id: 'q68', query: 'Hva er corpus noise og hvordan påvirker det retrieval?', expectedDocId: 'aeo-8', group: 'aeo', difficulty: 'medium' },
  { id: 'q69', query: 'Hvordan sjekker jeg om AI-søkemotorer siterer nettstedet mitt?', expectedDocId: 'aeo-9', group: 'aeo', difficulty: 'easy' },
  { id: 'q70', query: 'Hva er distractor-effekten i kontekstvinduet?', expectedDocId: 'aeo-10', group: 'aeo', difficulty: 'hard' },

  // ---- Group 8: Nøkkelordanalyse (10 queries) ----
  { id: 'q71', query: 'Hvordan klassifiserer jeg søkeintent for nøkkelord?', expectedDocId: 'nokkel-1', group: 'nokkelord', difficulty: 'medium' },
  { id: 'q72', query: 'Hva er nøkkelord-kannibalisering og hvordan fikser jeg det?', expectedDocId: 'nokkel-5', group: 'nokkelord', difficulty: 'easy' },
  { id: 'q73', query: 'Hvorfor konverterer long-tail søkeord bedre?', expectedDocId: 'nokkel-2', group: 'nokkelord', difficulty: 'easy' },
  { id: 'q74', query: 'Hva er topic clusters og nøkkelordklynger?', expectedDocId: 'nokkel-3', group: 'nokkelord', difficulty: 'easy' },
  { id: 'q75', query: 'Hvor lavt er søkevolumet for norske nøkkelord sammenlignet med engelske?', expectedDocId: 'nokkel-4', group: 'nokkelord', difficulty: 'medium' },
  { id: 'q76', query: 'Hvordan bruker jeg Google Trends for å finne sesongvariasjon?', expectedDocId: 'nokkel-6', group: 'nokkelord', difficulty: 'easy' },
  { id: 'q77', query: 'Hvordan finner jeg nøkkelordgap mot konkurrentene?', expectedDocId: 'nokkel-7', group: 'nokkelord', difficulty: 'medium' },
  { id: 'q78', query: 'Kan People Also Ask brukes som kilde til innholdsideer?', expectedDocId: 'nokkel-8', group: 'nokkelord', difficulty: 'medium' },
  { id: 'q79', query: 'Hva betyr keyword difficulty og hvor bør jeg starte?', expectedDocId: 'nokkel-9', group: 'nokkelord', difficulty: 'easy' },
  { id: 'q80', query: 'Bør jeg velge nøkkelord basert på søkevolum eller SERP-konkurranse?', expectedDocId: 'nokkel-10', group: 'nokkelord', difficulty: 'hard' },

  // ---- Group 9: CRO (10 queries) ----
  { id: 'q81', query: 'Hvordan optimaliserer jeg landingssider for norske B2B-bedrifter?', expectedDocId: 'cro-1', group: 'cro', difficulty: 'hard' },
  { id: 'q82', query: 'Hva er exit-intent popups og fungerer de?', expectedDocId: 'cro-6', group: 'cro', difficulty: 'easy' },
  { id: 'q83', query: 'Hvor lang tid tar en A/B-test på norske nettsteder?', expectedDocId: 'cro-2', group: 'cro', difficulty: 'medium' },
  { id: 'q84', query: 'Hvilken CTA-tekst konverterer best?', expectedDocId: 'cro-3', group: 'cro', difficulty: 'easy' },
  { id: 'q85', query: 'Hvor mye påvirker antall skjemafelt konverteringsraten?', expectedDocId: 'cro-4', group: 'cro', difficulty: 'medium' },
  { id: 'q86', query: 'Hva viser heatmap-analyse om brukeratferd?', expectedDocId: 'cro-5', group: 'cro', difficulty: 'easy' },
  { id: 'q87', query: 'Hva er best practice for SaaS-prissider?', expectedDocId: 'cro-7', group: 'cro', difficulty: 'medium' },
  { id: 'q88', query: 'Hvorfor er mobilkonvertering lavere enn desktop?', expectedDocId: 'cro-8', group: 'cro', difficulty: 'medium' },
  { id: 'q89', query: 'Kan personalisering basert på trafikkilde øke konverteringen?', expectedDocId: 'cro-9', group: 'cro', difficulty: 'hard' },
  { id: 'q90', query: 'Hvilke tillitssignaler øker konverteringsraten mest?', expectedDocId: 'cro-10', group: 'cro', difficulty: 'medium' },

  // ---- Group 10: Internasjonalt SEO (10 queries) ----
  { id: 'q91', query: 'Hvordan implementerer jeg hreflang for nordiske nettsteder?', expectedDocId: 'intl-1', group: 'internasjonalt-seo', difficulty: 'medium' },
  { id: 'q92', query: 'Hva er riktig domenestruktur for flere nordiske markeder?', expectedDocId: 'intl-2', group: 'internasjonalt-seo', difficulty: 'easy' },
  { id: 'q93', query: 'Hvorfor rangerer maskinoversatte sider dårlig?', expectedDocId: 'intl-3', group: 'internasjonalt-seo', difficulty: 'easy' },
  { id: 'q94', query: 'Hva er forskjellen på norske, svenske og danske SEO-søkeord?', expectedDocId: 'intl-4', group: 'internasjonalt-seo', difficulty: 'medium' },
  { id: 'q95', query: 'Bør jeg sette opp separate GSC-properties per land?', expectedDocId: 'intl-5', group: 'internasjonalt-seo', difficulty: 'easy' },
  { id: 'q96', query: 'Hjelper lokale lenker fra andre nordiske land med geotargeting?', expectedDocId: 'intl-6', group: 'internasjonalt-seo', difficulty: 'medium' },
  { id: 'q97', query: 'Må jeg tilpasse valuta og måleenheter per marked?', expectedDocId: 'intl-7', group: 'internasjonalt-seo', difficulty: 'easy' },
  { id: 'q98', query: 'Hva betyr innholdslokalisering utover ren oversettelse?', expectedDocId: 'intl-8', group: 'internasjonalt-seo', difficulty: 'medium' },
  { id: 'q99', query: 'Hvorfor bør finsk SEO behandles separat fra skandinavisk?', expectedDocId: 'intl-9', group: 'internasjonalt-seo', difficulty: 'hard' },
  { id: 'q100', query: 'Kan hreflang implementeres via HTTP-headers i stedet for HTML?', expectedDocId: 'intl-10', group: 'internasjonalt-seo', difficulty: 'medium' },

  // ---- Group 11: Innholdsstrategi (10 queries) ----
  { id: 'q101', query: 'Hva er content audit og hvorfor bør jeg gjennomføre det?', expectedDocId: 'strategi-1', group: 'innholdsstrategi', difficulty: 'medium' },
  { id: 'q102', query: 'Hvor ofte bør en B2B-bedrift publisere blogginnlegg?', expectedDocId: 'strategi-2', group: 'innholdsstrategi', difficulty: 'easy' },
  { id: 'q103', query: 'Hvordan bygger topic clusters tematisk autoritet?', expectedDocId: 'strategi-3', group: 'innholdsstrategi', difficulty: 'medium' },
  { id: 'q104', query: 'Er det bedre å oppdatere gamle artikler enn å skrive nye?', expectedDocId: 'strategi-4', group: 'innholdsstrategi', difficulty: 'medium' },
  { id: 'q105', query: 'Hvordan gjenbruker jeg innhold på tvers av kanaler?', expectedDocId: 'strategi-5', group: 'innholdsstrategi', difficulty: 'easy' },
  { id: 'q106', query: 'Hva er skyscraper-teknikken for innholdsproduksjon?', expectedDocId: 'strategi-6', group: 'innholdsstrategi', difficulty: 'easy' },
  { id: 'q107', query: 'Hvordan kobler jeg nøkkelord til faser i kjøpsreisen?', expectedDocId: 'strategi-7', group: 'innholdsstrategi', difficulty: 'hard' },
  { id: 'q108', query: 'Hva er content gap-analyse og hvordan gjør jeg det?', expectedDocId: 'strategi-8', group: 'innholdsstrategi', difficulty: 'easy' },
  { id: 'q109', query: 'Hva betyr E-E-A-T og hvorfor er det viktig for SEO?', expectedDocId: 'strategi-9', group: 'innholdsstrategi', difficulty: 'easy' },
  { id: 'q110', query: 'Hva er optimal artikkellengde for norske B2B-blogger?', expectedDocId: 'strategi-10', group: 'innholdsstrategi', difficulty: 'medium' },

  // ---- Group 12: SEO-analyse og rapportering (10 queries) ----
  { id: 'q111', query: 'Hva er viktigste funksjoner i Google Search Console for SEO?', expectedDocId: 'analyse-1', group: 'seo-analyse', difficulty: 'medium' },
  { id: 'q112', query: 'Hvordan setter jeg opp GA4 event-tracking for SEO?', expectedDocId: 'analyse-2', group: 'seo-analyse', difficulty: 'medium' },
  { id: 'q113', query: 'Hvilke KPIer bør jeg rapportere på i SEO?', expectedDocId: 'analyse-3', group: 'seo-analyse', difficulty: 'hard' },
  { id: 'q114', query: 'Hvilket rank-tracking-verktøy fungerer best for norske søkeord?', expectedDocId: 'analyse-4', group: 'seo-analyse', difficulty: 'medium' },
  { id: 'q115', query: 'Hvor ofte bør jeg gjennomføre teknisk SEO-audit?', expectedDocId: 'analyse-5', group: 'seo-analyse', difficulty: 'easy' },
  { id: 'q116', query: 'Hvordan sporer jeg konverteringer fra organisk trafikk i GA4?', expectedDocId: 'analyse-6', group: 'seo-analyse', difficulty: 'hard' },
  { id: 'q117', query: 'Hvor finner jeg Core Web Vitals-rapporten?', expectedDocId: 'analyse-7', group: 'seo-analyse', difficulty: 'easy' },
  { id: 'q118', query: 'Hvordan benchmarker jeg mot konkurrenter i SEO?', expectedDocId: 'analyse-8', group: 'seo-analyse', difficulty: 'medium' },
  { id: 'q119', query: 'Hvordan beregner jeg langsiktig ROI for SEO?', expectedDocId: 'analyse-9', group: 'seo-analyse', difficulty: 'hard' },
  { id: 'q120', query: 'Kan Looker Studio koble GSC og GA4 i ett dashboard?', expectedDocId: 'analyse-10', group: 'seo-analyse', difficulty: 'easy' },
];
