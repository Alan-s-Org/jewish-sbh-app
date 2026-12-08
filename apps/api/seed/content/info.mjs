/**
 * Pages d'infos de départ, reprises de www.jewishsbh.com (en anglais) et réécrites en FR et EN.
 * Toutes portent le statut « à relire » : l'équipe les corrige ensuite dans l'app.
 */

const SITE = "https://www.jewishsbh.com";
const PHONE = "+590 690 71 21 37";
const WHATSAPP = "https://wa.me/590690712137";
const FACEBOOK = "https://www.facebook.com/Jewishstbarth";
const INSTAGRAM = "https://www.instagram.com/jewishstbarth";
const MAP = "https://maps.google.com/?q=Gustavia+St+Barthelemy&z=15";
const MAIL_INFO = "info@jewishsbh.com";
const MAIL_RAV = "rabbi@jewishsbh.com";
const MAIL_MUSHKIE = "Mushkie@JewishSBH.com";

export const infoPages = [
  {
    slug: "a-propos",
    kind: "info",
    position: 1,
    title: { fr: "Qui sommes-nous", en: "About us" },
    body: {
      fr: `Le **Habad de Saint-Barth** est né pour créer une communauté autour des Juifs qui vivent sur l'île ou qui y passent.

Notre but : partager les valeurs juives traditionnelles dans un cadre chaleureux, où chacun est le bienvenu, quel que soit son parcours.

Nous vous accueillons aux offices de Shabbat et des fêtes, aux programmes et aux cours, et nous vous aidons pour la nourriture casher.

Nous accueillons les Juifs de tous horizons et de toutes sensibilités.

Le **Rav Yitz'hok et Mouchky Gurewitch** vivent sur l'île avec leurs trois filles depuis février 2015. Ils sont toujours heureux de rencontrer de nouveaux amis et de rendre service. N'hésitez pas à les contacter lors de votre prochain séjour !

*Un havre pour l'âme* : c'est la devise du centre (« A Soulful Oasis »).

Pour en savoir plus sur le mouvement, voir [À propos du Habad-Loubavitch](/info/habad-loubavitch).`,
      en: `**Chabad of S. Barth** was founded to build a community for Jews who live on the island or are visiting.

Our goal is to share traditional Jewish values in a warm setting where everyone is welcome, whatever their background.

We welcome Jews of all backgrounds and affiliations.

**Rabbi Yitzchok and Mushkie Gurewitch** have lived on the island with their three daughters since February 2015. They are always happy to meet new friends and help out in whichever way they can. Please be in touch on your next visit!

*A Soulful Oasis* is the center's motto.

To learn more about the movement, see [About Chabad-Lubavitch](/info/habad-loubavitch).`,
    },
  },
  {
    slug: "visiteurs",
    kind: "info",
    position: 2,
    title: { fr: "Vous êtes de passage", en: "Visiting the island" },
    body: {
      fr: `## Le centre de Gustavia
Passez au centre, à deux pas des boutiques de Gustavia, pour mettre les tefillin, feuilleter des livres sur des sujets juifs ou profiter de la bibliothèque des enfants, dans un cadre agréable et chaleureux. Café, thé et en-cas casher vous attendent. Des sandwichs peuvent être commandés à l'avance.

## Shabbat
L'office du Shabbat matin a lieu à **10h30** au Habad de Gustavia, suivi d'un Kiddouch.

Vous logez ailleurs sur l'île ? Nous pouvons organiser un minyane dans votre villa : nous apportons le Sefer Torah, les siddourim, les talitot et de quoi faire le Kiddouch.

## En semaine
Il n'y a pas de minyane tous les jours. Si vous devez dire le Kaddish, prévenez-nous : nous ferons de notre mieux pour vous aider à organiser un minyane.

## Cuisine casher
Vous logez dans une villa avec cuisine ? Nous pouvons la cachériser avant votre arrivée.

## Mikvé
Saint-Barth n'a pas de bâtiment de mikvé : voir la page [Mikvé](/info/mikve).`,
      en: `## The Gustavia center
Stop by, right around the corner from the shops in Gustavia, to put on tefillin, browse books on Jewish topics or explore the children's library, in a comfortable and welcoming setting. Coffee, tea and kosher snacks are on hand, and sandwiches can be ordered in advance.

## Shabbat
Shabbat morning services are at **10:30** at Chabad in Gustavia, followed by a Kiddush.

Staying elsewhere on the island? We can arrange a minyan at your villa and bring a Torah, siddurim, tallitot and everything for Kiddush.

## During the week
There is no regular weekday minyan. If you need one to say Kaddish, let us know and we will do our best to help you organize it.

## Kosher kitchen
Staying in a villa with a kitchen? We can kosher it before you arrive.

## Mikvah
There is no mikvah building on St Barth: see the [Mikvah](/info/mikve) page.`,
    },
  },
  {
    slug: "synagogue-cours",
    kind: "info",
    position: 3,
    title: { fr: "Synagogue et cours", en: "Synagogue and classes" },
    body: {
      fr: `## Offices
Les prières du Shabbat ont lieu chaque semaine au centre Habad de Gustavia, ainsi que les séances d'étude. Si vous souhaitez visiter la synagogue, contactez-nous.

## Étude individuelle
Tout au long de la semaine, des cours portent sur le sujet choisi par chacun. Que vous soyez à Saint-Barth pour un court séjour ou pour plus longtemps, contactez-nous pour fixer une séance : vous choisissez le thème, nous organisons le reste.

## Cours de bar et bat-mitsva
Quand votre enfant approche de 12 ou 13 ans, il est important qu'il comprenne son héritage. Nous proposons un programme sur mesure, adapté à ce qu'il sait déjà.`,
      en: `## Services
Weekly Shabbat prayers are held at the Chabad Center in Gustavia, along with our learning sessions. If you would like to visit the synagogue, please be in touch.

## Individual learning
Throughout the week we have various classes, focused on the topic each person chooses. Whether you are on St Barth for a brief stay or plan to spend more time here, get in touch to schedule a study session: you pick the topic and we arrange the rest.

## Bar/bat mitzvah lessons
As your child approaches 12 or 13, it is important for them to understand their heritage. We offer a custom-made program to suit your child's knowledge.`,
    },
  },
  {
    slug: "cacherout",
    kind: "info",
    position: 4,
    title: { fr: "Manger casher", en: "Kosher food" },
    body: {
      fr: `## Courses
Des produits casher sont en vente dans les épiceries de toute l'île. En plus des produits venus des États-Unis qui portent un label casher, il existe d'autres aliments (riz, pâtes…) pour lesquels des options casher sont disponibles. Pour un produit précis, n'hésitez pas à nous demander.

- **Foodland** : un choix de viande et de poulet casher.
- **American Gourmet** (rue du Général de Gaulle, Gustavia) : un grand choix de produits spécialisés, dont beaucoup sont casher, et un petit choix de viandes crues casher.
- **L'Épicerie du Goût** (Villa Créole, Saint-Jean) : divers produits casher, dont de la viande et des produits laitiers.
- **Monoprix**, à Lorient : un choix de viande et de poulet casher.

## Pain
Vous pouvez acheter une *baguette Tradition* à la boulangerie **La Petite Colombe**, sur la route de Colombier.

## Vin
Du vin casher est disponible dans de nombreux magasins. Les références changent sans cesse.

- **American Gourmet**
- **Marché U**
- **La Cave du Port Franc** (à Public)
- **Le Goût du Vin** (rue du Roi Oscar II, Gustavia)
- **Le Cellier du Gouverneur** (en face d'AMC, Gustavia)
- **Baron Rothschild** (Gustavia)
- **L'Épicerie du Goût** (Villa Créole, Saint-Jean)

## Traiteur, sandwichs, viande et vin
Pour un repas de Shabbat, des sandwichs, de la viande ou du vin, écrivez-nous : [${MAIL_INFO}](mailto:${MAIL_INFO}).`,
      en: `## Grocery shopping
There is a variety of kosher products available in the grocery stores throughout the island. In addition to the products that come from America and carry a kosher symbol, there are various other foods for which kosher options exist, such as rice and pasta. For specific products, don't hesitate to contact us.

- **Foodland** has a selection of kosher meat and chicken.
- **American Gourmet** (Rue du Général de Gaulle, Gustavia) has a large variety of specialty products, many of them kosher, and a small selection of raw kosher meats.
- **L'Épicerie du Goût** (Villa Créole, St Jean) has a variety of kosher products, including meat and dairy items.
- **Monoprix** in Lorient has a selection of kosher meat and chicken.

## Bread
You can buy *Baguette Tradition* at the bakery **La Petite Colombe**, on the road towards Colombier.

## Wine
Kosher wine is available in many stores. The availability is constantly changing.

- **American Gourmet**
- **Marché U**
- **La Cave du Port Franc** (in Public)
- **Le Goût du Vin** (Rue du Roi Oscar II, Gustavia)
- **Le Cellier du Gouverneur** (across from AMC, Gustavia)
- **Baron Rothschild** (Gustavia)
- **L'Épicerie du Goût** (Villa Créole, St Jean)

## Shabbat catering, sandwiches, meat and wine
For Shabbat catering, sandwich, meat or wine options, email us at [${MAIL_INFO}](mailto:${MAIL_INFO}).`,
    },
  },
  {
    slug: "mikve",
    kind: "info",
    position: 5,
    title: { fr: "Mikvé", en: "Mikvah" },
    body: {
      fr: `Il n'y a pour l'instant pas de bâtiment de mikvé à Saint-Barth. Si vous avez besoin d'un mikvé pendant votre séjour, écrivez à Mouchky : [${MAIL_MUSHKIE}](mailto:${MAIL_MUSHKIE}). Elle vous aidera avec plaisir à utiliser la mer.`,
      en: `Currently there is no mikvah building on the island of St Barth. Should you need to use a mikvah during your stay, please email Mushkie at [${MAIL_MUSHKIE}](mailto:${MAIL_MUSHKIE}). She will be happy to help you with using the ocean.`,
    },
  },
  {
    slug: "contact",
    kind: "info",
    position: 6,
    title: { fr: "Contact", en: "Contact" },
    body: {
      fr: `**Habad de Saint-Barth**
Gustavia, 97133 Saint-Barthélemy

[Plan et itinéraire](${MAP})

## Le Rav et son épouse
- **Rav Yitz'hok Gurewitch**, codirecteur : [${MAIL_RAV}](mailto:${MAIL_RAV})
- **Mouchky Gurewitch** : [${MAIL_MUSHKIE}](mailto:${MAIL_MUSHKIE})

## Nous joindre
- Téléphone : [${PHONE}](tel:+590690712137)
- WhatsApp : [${PHONE}](${WHATSAPP})
- Informations générales, traiteur : [${MAIL_INFO}](mailto:${MAIL_INFO})
- Facebook : [Jewishstbarth](${FACEBOOK})
- Instagram : [@jewishstbarth](${INSTAGRAM})
- Site : [jewishsbh.com](${SITE})`,
      en: `**Chabad of S. Barth**
Gustavia, 97133 St Barthélemy

[Map and directions](${MAP})

## The Rabbi and his wife
- **Rabbi Yitzchok Gurewitch**, co-director: [${MAIL_RAV}](mailto:${MAIL_RAV})
- **Mushkie Gurewitch**: [${MAIL_MUSHKIE}](mailto:${MAIL_MUSHKIE})

## Get in touch
- Phone: [${PHONE}](tel:+590690712137)
- WhatsApp: [${PHONE}](${WHATSAPP})
- General information, catering: [${MAIL_INFO}](mailto:${MAIL_INFO})
- Facebook: [Jewishstbarth](${FACEBOOK})
- Instagram: [@jewishstbarth](${INSTAGRAM})
- Website: [jewishsbh.com](${SITE})`,
    },
  },
  {
    slug: "dons",
    kind: "info",
    position: 7,
    title: { fr: "Faire un don", en: "Donate" },
    body: {
      fr: `Le centre vit grâce à vos dons : offices, Kiddouch, cours et accueil des visiteurs. **Oui, je souhaite soutenir le Habad de Saint-Barth !**

Le don se fait sur le site du centre :
- ponctuel ou **mensuel** (« un don mensuel nous aide à préparer l'avenir ») ;
- montants proposés : 180, 360, 500, 1 000, 1 800 ou 3 600 $, ou le montant de votre choix ;
- carte bancaire, ou fonds de dotation (*Donor Advised Fund*) via GiveChariot ;
- case facultative pour couvrir les frais de traitement (2,8 %) ;
- un champ « dédicace ou message ».

Une question ? [${MAIL_RAV}](mailto:${MAIL_RAV}) ou ${PHONE}.

[Faire un don sur le site](${SITE}/4970020)`,
      en: `The center runs on your donations: services, Kiddush, classes and welcoming visitors. **Yes, I would like to support Chabad of S. Barth!**

Donations are made on the center's website:
- one-time or **monthly** ("a monthly gift helps us plan for the future");
- suggested amounts: $180, $360, $500, $1,000, $1,800 or $3,600, or an amount of your choice;
- credit card, or a Donor Advised Fund through GiveChariot;
- an optional box to cover processing costs (2.8%);
- a "dedication or note" field.

Questions? [${MAIL_RAV}](mailto:${MAIL_RAV}) or ${PHONE}.

[Donate on the website](${SITE}/4970020)`,
    },
  },
  {
    slug: "habad-loubavitch",
    kind: "info",
    position: 8,
    title: { fr: "À propos du Habad-Loubavitch", en: "About Chabad-Lubavitch" },
    body: {
      fr: `## La philosophie
Le Habad-Loubavitch est une philosophie, un mouvement et une organisation. On le considère comme la force la plus dynamique de la vie juive aujourd'hui.

« Habad » est un acronyme hébreu des trois facultés intellectuelles : *'Ho'khma* (sagesse), *Bina* (compréhension) et *Daat* (connaissance). La philosophie du mouvement, la dimension la plus profonde de la Torah de D.ieu, enseigne la compréhension et la reconnaissance du Créateur, le rôle et le but de la création, et l'importance de la mission unique de chaque créature. Elle guide chacun à affiner et à maîtriser tous ses actes et tous ses sentiments par la sagesse, la compréhension et la connaissance.

Lubavitch est le nom de la ville de Russie blanche où le mouvement a eu son siège pendant plus d'un siècle. En russe, Lubavitch signifie « la ville de l'amour fraternel ». Ce nom exprime l'essence de la responsabilité et de l'amour que la philosophie du Habad suscite envers chaque Juif.

## Le mouvement
Depuis ses débuts, il y a 250 ans, le mouvement Habad-Loubavitch, une branche du hassidisme, a gagné la Russie puis les pays voisins. Il a donné aux érudits des réponses qui leur échappaient, et aux simples paysans un amour dont ils avaient été privés. Sa philosophie et ses fidèles ont fini par atteindre presque tous les coins du monde et toucher presque tous les aspects de la vie juive.

## La direction
Le mouvement est guidé par l'enseignement de ses sept dirigeants (les « Rebbes »), à commencer par le Rav Chnéour Zalman de Liadi, de mémoire bénie (1745-1812). Ils ont exposé les aspects les plus raffinés et les plus délicats de la mystique juive, créant un corpus d'étude de plusieurs milliers de livres. Ils ont incarné les qualités bibliques de piété et de direction. Et ils se sont occupés non seulement du Habad-Loubavitch, mais de l'ensemble de la vie juive, spirituelle et matérielle. Aucune personne ni aucun détail n'était trop petit ou trop insignifiant pour leur amour et leur dévouement.

À notre époque, le Rabbi de Loubavitch, le Rav Menahem Mendel Schneerson, de mémoire bénie (1902-1994), connu simplement comme « le Rabbi », a guidé le judaïsme d'après la Shoah vers la sécurité, après les ravages de cette catastrophe.

## L'organisation
Les origines de l'organisation actuelle remontent au début des années 1940, lorsque le sixième Rabbi de Loubavitch, le Rav Yossef Yits'hak Schneersohn, de mémoire bénie (1880-1950), a confié à son gendre et futur successeur, le Rav Menahem Mendel, la direction des branches éducatives et sociales qui venaient d'être fondées.

Poussé par son profond amour pour chaque Juif, son optimisme sans limite et son esprit de sacrifice, le Rabbi a lancé une série éblouissante de programmes, de services et d'institutions au service de chaque Juif.

Aujourd'hui, plus de 6 000 familles d'émissaires à plein temps (dont 2 500 aux États-Unis) appliquent des principes et une philosophie vieux de 250 ans et dirigent plus de 3 500 institutions, avec des dizaines de milliers de collaborateurs, au service du peuple juif dans le monde entier.

*Texte de Chabad.org (traduction libre, à relire par le Rav). Article d'origine :* [About Chabad-Lubavitch](https://www.chabad.org/library/article_cdo/aid/36226/jewish/About-Chabad-Lubavitch.htm)`,
      en: `## The Philosophy
Chabad-Lubavitch is a philosophy, a movement, and an organization. It is considered to be the most dynamic force in Jewish life today.

The word "Chabad" is a Hebrew acronym for the three intellectual faculties of *chochmah* (wisdom), *binah* (comprehension) and *da'at* (knowledge). The movement's system of Jewish religious philosophy, the deepest dimension of G-d's Torah, teaches understanding and recognition of the Creator, the role and purpose of creation, and the importance and unique mission of each creature. This philosophy guides a person to refine and govern his or her every act and feeling through wisdom, comprehension and knowledge.

The word "Lubavitch" is the name of the town in White Russia where the movement was based for more than a century. Appropriately, the word Lubavitch in Russian means the "city of brotherly love." The name Lubavitch conveys the essence of the responsibility and love engendered by the Chabad philosophy toward every single Jew.

## The Movement
Following its inception 250 years ago, the Chabad-Lubavitch movement, a branch of Hasidism, swept through Russia and spread in surrounding countries as well. It provided scholars with answers that eluded them, and simple farmers with a love that had been denied them. Eventually the philosophy of Chabad-Lubavitch and its adherents reached almost every corner of the world and affected almost every facet of Jewish life.

## The Leadership
The movement is guided by the teachings of its seven leaders ("Rebbes"), beginning with Rabbi Schneur Zalman of Liadi of righteous memory (1745-1812). These leaders expounded upon the most refined and delicate aspects of Jewish mysticism, creating a corpus of study thousands of books strong. They personified the age-old Biblical qualities of piety and leadership. And they concerned themselves not only with Chabad-Lubavitch, but with the totality of Jewish life, spiritual and physical. No person or detail was too small or insignificant for their love and dedication.

In our generation, the Lubavitcher Rebbe, Rabbi Menachem Mendel Schneerson of righteous memory (1902-1994), known simply as "the Rebbe," guided post-Holocaust Jewry to safety from the ravages of that devastation.

## The Organization
The origins of today's Chabad-Lubavitch organization can be traced to the early 1940s, when the sixth Lubavitcher Rebbe, Rabbi Yosef Yitzchak Schneersohn of righteous memory (1880-1950), appointed his son-in-law and later successor, Rabbi Menachem Mendel, to head the newly founded educational and social service arms of the movement.

Motivated by his profound love for every Jew and spurred by his boundless optimism and self-sacrifice, the Rebbe set into motion a dazzling array of programs, services and institutions to serve every Jew.

Today over 6,000 full-time emissary families (2,500 in the United States) apply 250-year-old principles and philosophy to direct more than 3,500 institutions (and a workforce that numbers in the tens of thousands) dedicated to the welfare of the Jewish people worldwide.

*Text from Chabad.org. Original article:* [About Chabad-Lubavitch](https://www.chabad.org/library/article_cdo/aid/36226/jewish/About-Chabad-Lubavitch.htm)`,
    },
  },
  {
    slug: "confidentialite",
    kind: "info",
    position: 9,
    title: { fr: "Confidentialité", en: "Privacy policy" },
    body: {
      fr: `Votre vie privée compte pour nous. Cette page explique ce que fait l'app du Habad de Saint-Barth de vos informations. Elle est à relire par le Rav.

## Ce que nous recueillons
- **Votre compte** : votre prénom, votre langue et, si vous vous connectez avec Apple, l'identifiant fourni par Apple (éventuellement une adresse e-mail relais).
- **Vos réponses** : « je participe / je ne participe pas » aux appels, « oui / peut-être / non » aux événements, et vos demandes au Rav.
- **Votre présence sur l'île** : l'app lit votre position à l'ouverture, ou votre réglage « j'habite l'île », pour n'envoyer les appels qu'aux personnes présentes. La position précise n'est pas conservée.
- **Votre téléphone** : un identifiant de notification, pour vous envoyer les alertes.

## Ce que nous en faisons
Ces informations servent seulement à faire fonctionner l'app : appels à rassemblement, événements, rappels et réponses du Rav. Nous ne vendons, ne louons et ne partageons vos informations avec aucune organisation extérieure, sauf si la loi l'exige.

## Hébergement et sécurité
Les données sont hébergées chez Cloudflare. Les informations échangées avec le serveur sont chiffrées.

## Vos droits
Vous pouvez demander à consulter, corriger ou **supprimer votre compte et vos données** en écrivant à [${MAIL_RAV}](mailto:${MAIL_RAV}) : nous traitons votre demande sous 30 jours.

## Le site jewishsbh.com
Le site du centre, fourni par Chabad.org, a sa propre [politique de confidentialité](${SITE}/4026210).

## Questions
Écrivez-nous : [${MAIL_RAV}](mailto:${MAIL_RAV}).`,
      en: `Your privacy matters to us. This page explains what the Chabad of S. Barth app does with your information. It is to be reviewed by the Rabbi.

## What we collect
- **Your account**: your first name, your language and, if you sign in with Apple, the identifier provided by Apple (possibly a relay e-mail address).
- **Your answers**: "I'm coming / I'm not coming" to calls, "yes / maybe / no" to events, and your requests to the Rabbi.
- **Whether you are on the island**: the app reads your location when it opens, or your "I live on the island" setting, so calls only go to people who are present. Your precise location is not stored.
- **Your phone**: a notification identifier, to send you alerts.

## What we do with it
This information is only used to run the app: gathering calls, events, reminders and the Rabbi's replies. We do not sell, rent or share your information with any outside organization, except where the law requires it.

## Hosting and security
Data is hosted by Cloudflare. Information exchanged with the server is encrypted.

## Your rights
You can ask to see, correct or **delete your account and data** by writing to [${MAIL_RAV}](mailto:${MAIL_RAV}): we handle requests within 30 days.

## The jewishsbh.com website
The center's website, provided by Chabad.org, has its own [privacy policy](${SITE}/4026210).

## Questions
Write to us: [${MAIL_RAV}](mailto:${MAIL_RAV}).`,
    },
  },
];
