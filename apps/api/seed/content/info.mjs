/**
 * Pages d'infos de départ, reprises de www.jewishsbh.com (en anglais) et réécrites en FR et EN.
 * Toutes portent le statut « à relire » : l'équipe les corrige ensuite dans l'app.
 */

const SITE = "https://www.jewishsbh.com";
const PHONE = "+590 690 71 21 37";
const WHATSAPP = "https://wa.me/590690712137";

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

Le **Rav Yitz'hok et Mouchky Gurewitch** vivent sur l'île avec leurs trois filles depuis février 2015. N'hésitez pas à les contacter avant votre prochain séjour.`,
      en: `**Chabad of S. Barth** was founded to build a community for Jews who live on the island or are visiting.

Our goal is to share traditional Jewish values in a warm setting where everyone is welcome, whatever their background.

Join us for Shabbat and holiday services, programs and classes, and let us help you with kosher food.

**Rabbi Yitzchok and Mushkie Gurewitch** have lived on the island with their three daughters since February 2015. Feel free to reach out before your next trip.`,
    },
  },
  {
    slug: "visiteurs",
    kind: "info",
    position: 2,
    title: { fr: "Vous êtes de passage", en: "Visiting the island" },
    body: {
      fr: `## Le centre de Gustavia
Passez au centre pour mettre les tefillin, feuilleter un livre ou profiter de la bibliothèque des enfants. Café, thé et en-cas casher vous attendent. Des sandwichs peuvent être commandés à l'avance.

## Shabbat
L'office du Shabbat matin a lieu à **10h30** au Habad de Gustavia, suivi d'un Kiddouch.

Vous logez ailleurs sur l'île ? Nous pouvons organiser un minyane dans votre villa : nous apportons le Sefer Torah, les siddourim, les talitot et de quoi faire le Kiddouch.

## En semaine
Il n'y a pas de minyane tous les jours. Si vous devez dire le Kaddish, prévenez-nous : nous ferons tout pour réunir dix hommes.

## Cuisine casher
Nous pouvons cachériser la cuisine de votre villa avant votre arrivée.`,
      en: `## The Gustavia center
Drop by to put on tefillin, browse a Jewish book or enjoy the children's library. Coffee, tea and kosher snacks are on hand, and sandwiches can be ordered in advance.

## Shabbat
Shabbat morning services are at **10:30** at Chabad in Gustavia, followed by a Kiddush.

Staying elsewhere on the island? We can arrange a minyan at your villa and bring a Torah, siddurim, tallitot and everything for Kiddush.

## During the week
There is no daily minyan. If you need to say Kaddish, let us know and we will do our best to gather ten men.

## Kosher kitchen
We can kosher your villa kitchen before you arrive.`,
    },
  },
  {
    slug: "synagogue-cours",
    kind: "info",
    position: 3,
    title: { fr: "Synagogue et cours", en: "Synagogue and classes" },
    body: {
      fr: `## Offices
Les prières et l'étude du Shabbat ont lieu chaque semaine au centre Habad de Gustavia. Si vous voulez venir, contactez-nous.

## Étudier
Des cours ont lieu toute la semaine, en tête à tête ou en petit groupe, sur le sujet de votre choix. Demandez une séance et choisissez le thème.

## Bar et bat-mitsva
Un programme sur mesure pour les enfants de 12 ou 13 ans, pour découvrir leur héritage, adapté à ce qu'ils savent déjà.`,
      en: `## Services
Shabbat prayers and study take place every week at the Chabad Center in Gustavia. If you would like to join, get in touch.

## Learning
Classes run throughout the week, one-on-one or in small groups, on the topic of your choice. Ask for a session and pick the subject.

## Bar and bat mitzvah
A custom program for children aged 12 or 13 to discover their heritage, tailored to what they already know.`,
    },
  },
  {
    slug: "cacherout",
    kind: "info",
    position: 4,
    title: { fr: "Manger casher", en: "Kosher food" },
    body: {
      fr: `On trouve beaucoup de produits casher sur l'île : certains viennent des États-Unis avec un label, d'autres (riz, pâtes…) sont casher par nature. Demandez-nous pour un produit précis.

## Magasins
- **Foodland** : viande et poulet.
- **American Gourmet**, Gustavia : produits spécialisés et un peu de viande crue casher.
- **L'Épicerie du Goût**, Villa Créole, Saint-Jean : viande et produits laitiers.
- **Monoprix**, Lorient : viande et poulet.

## Pain
La baguette Tradition de **La Petite Colombe**, sur la route de Colombier.

## Vin
Du vin casher se vend notamment chez American Gourmet, Marché U, La Cave du Port Franc, Le Goût du Vin, Le Cellier du Gouverneur, Baron Rothschild et L'Épicerie du Goût. Les références changent souvent.

## Traiteur
Repas de Shabbat, sandwichs, viande ou vin : écrivez-nous.`,
      en: `Many kosher products are sold on the island: some come from the US with a kosher symbol, others (rice, pasta…) are kosher by nature. Ask us about a specific product.

## Stores
- **Foodland**: meat and chicken.
- **American Gourmet**, Gustavia: specialty products and some raw kosher meat.
- **L'Épicerie du Goût**, Villa Créole, St Jean: meat and dairy.
- **Monoprix**, Lorient: meat and chicken.

## Bread
The Tradition baguette from **La Petite Colombe**, on the road to Colombier.

## Wine
Kosher wine is sold at American Gourmet, Marché U, La Cave du Port Franc, Le Goût du Vin, Le Cellier du Gouverneur, Baron Rothschild and L'Épicerie du Goût, among others. Stock changes often.

## Catering
Shabbat meals, sandwiches, meat or wine: write to us.`,
    },
  },
  {
    slug: "mikve",
    kind: "info",
    position: 5,
    title: { fr: "Mikvé", en: "Mikvah" },
    body: {
      fr: `Il n'y a pas de bâtiment de mikvé à Saint-Barth. Si vous en avez besoin, contactez-nous : une personne de la communauté vous aidera à utiliser la mer, dans la discrétion.`,
      en: `There is no mikvah building on St Barth. If you need one, contact us and a member of the community will discreetly help you use the ocean.`,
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

- Téléphone : [${PHONE}](tel:+590690712137)
- WhatsApp : [${PHONE}](${WHATSAPP})
- Instagram : [@jewishstbarth](https://www.instagram.com/jewishstbarth)
- Site : [jewishsbh.com](${SITE})`,
      en: `**Chabad of S. Barth**
Gustavia, 97133 St Barthélemy

- Phone: [${PHONE}](tel:+590690712137)
- WhatsApp: [${PHONE}](${WHATSAPP})
- Instagram: [@jewishstbarth](https://www.instagram.com/jewishstbarth)
- Website: [jewishsbh.com](${SITE})`,
    },
  },
  {
    slug: "dons",
    kind: "info",
    position: 7,
    title: { fr: "Faire un don", en: "Donate" },
    body: {
      fr: `Le centre vit grâce à vos dons : offices, Kiddouch, cours et accueil des visiteurs.

[Faire un don sur le site](${SITE}/4970020)`,
      en: `The center runs on your donations: services, Kiddush, classes and welcoming visitors.

[Donate on the website](${SITE}/4970020)`,
    },
  },
];
