/**
 * Albums de photos repris de www.jewishsbh.com (Photos et Événements passés).
 * Les images restent hébergées sur le réseau de Chabad.org, comme sur le site : l'app ne les copie pas.
 * Chaque entrée : [image en grand, miniature], chemins relatifs à {@link BASE}.
 */
export const BASE = "https://w2.chabad.org/media/images/";

export interface Album {
  slug: string;
  /** Clé de traduction du titre. */
  titleKey: string;
  /** Adresse de l'album sur le site, pour « voir sur le site ». */
  siteUrl: string;
  photos: [full: string, thumb: string][];
}

export const ALBUMS: Album[] = [
  {
    slug: "events",
    titleKey: "photos.events",
    siteUrl: "https://www.jewishsbh.com/templates/photogallery_cdo/aid/3354181/jewish/Previous-Events.htm",
    photos: [
      ["994/TiBy9945460.png", "994/sdoW9945461.png"],
      ["994/LufM9945462.jpg", "994/ELjD9945463.jpg"],
      ["963/AHIG9630729.jpg", "963/OqrM9630730.jpg"],
      ["963/Grgg9630731.jpg", "963/rveO9630732.jpg"],
      ["963/kyvx9630737.jpg", "963/UInX9630738.jpg"],
      ["963/LkXq9630739.jpg", "963/SQWp9630740.jpg"],
      ["963/fQwG9630735.jpg", "963/SwmP9630736.jpg"],
      ["963/Ppgv9630733.jpg", "963/fRWx9630734.jpg"],
      ["963/wjRq9630742.jpg", "963/HjeE9630743.jpg"],
    ],
  },
  {
    slug: "kliger-torah",
    titleKey: "photos.kliger",
    siteUrl:
      "https://www.jewishsbh.com/templates/photogallery_cdo/aid/3547495/jewish/Kliger-Torah-Inauguration-Ceremony-and-Celebration.htm",
    photos: [
      ["994/eGUG9945465.jpg", "994/BFBJ9945466.jpg"],
      ["994/VCbK9945467.jpg", "994/GOXC9945468.jpg"],
      ["994/imWu9945469.jpg", "994/SuhU9945470.jpg"],
      ["994/MFeH9945471.jpg", "994/AhVq9945472.jpg"],
      ["994/DdxO9945473.jpg", "994/MPUG9945474.jpg"],
      ["994/vjqf9945475.jpg", "994/Nlgk9945476.jpg"],
      ["994/EkiC9945477.jpg", "994/eTkx9945478.jpg"],
      ["994/kULo9945479.jpg", "994/DsUH9945480.jpg"],
      ["994/KtzF9945481.jpg", "994/MoYq9945482.jpg"],
      ["994/KgNK9945483.jpg", "994/IcOY9945484.jpg"],
      ["994/lzXL9945485.jpg", "994/PPJj9945486.jpg"],
      ["994/GQel9945487.jpg", "994/EMfA9945488.jpg"],
      ["994/dDKE9945489.jpg", "994/SwjH9945490.jpg"],
      ["994/ikNQ9945491.jpg", "994/RLRt9945492.jpg"],
      ["994/bclF9945493.jpg", "994/dDuv9945494.jpg"],
      ["994/TCjj9945496.jpg", "994/MtNY9945497.jpg"],
      ["994/jlGt9945498.jpg", "994/HoZm9945499.jpg"],
      ["994/foIG9945500.jpg", "994/mWYl9945501.jpg"],
      ["994/YnKN9945502.jpg", "994/enzO9945503.jpg"],
      ["994/TdWe9945504.jpg", "994/CIET9945505.jpg"],
      ["994/cwpq9945506.jpg", "994/IJol9945507.jpg"],
      ["994/NhCo9945508.jpg", "994/OnSs9945509.jpg"],
      ["994/OUkw9945510.jpg", "994/hohx9945511.jpg"],
      ["994/usCs9945512.jpg", "994/wtgg9945513.jpg"],
      ["994/dqaH9945514.jpg", "994/MBXl9945515.jpg"],
      ["994/Fqtb9945516.jpg", "994/phdJ9945517.jpg"],
      ["994/ceFJ9945518.jpg", "994/HPfp9945519.jpg"],
      ["994/Cqik9945520.jpg", "994/SHFC9945521.jpg"],
      ["994/mFPz9945522.jpg", "994/cpeO9945523.jpg"],
      ["994/IDXH9945524.jpg", "994/gcMN9945525.jpg"],
      ["994/mbLt9945526.jpg", "994/ICFa9945527.jpg"],
      ["994/IxMh9945528.jpg", "994/oeZw9945529.jpg"],
      ["994/GyhJ9945530.jpg", "994/TQHz9945531.jpg"],
      ["994/wAYg9945532.jpg", "994/ESoO9945533.jpg"],
      ["994/olaM9945534.jpg", "994/LOMC9945535.jpg"],
      ["994/djwg9945536.jpg", "994/OcZy9945537.jpg"],
      ["994/QUPF9945538.jpg", "994/bIlW9945539.jpg"],
      ["994/qfnC9945540.jpg", "994/YaCy9945541.jpg"],
      ["994/yBCb9945542.jpg", "994/JOxr9945543.jpg"],
      ["994/MsLj9945544.jpg", "994/rDfN9945545.jpg"],
      ["994/TshM9945546.jpg", "994/YNyM9945547.jpg"],
      ["994/eUPZ9945548.jpg", "994/kxWb9945549.jpg"],
      ["994/pXwl9945551.jpg", "994/QDMp9945552.jpg"],
      ["994/GKfD9945553.jpg", "994/Lvej9945554.jpg"],
      ["994/wtVc9945557.jpg", "994/hcgD9945558.jpg"],
      ["994/fUqv9945559.jpg", "994/cuwy9945560.jpg"],
      ["994/KIKg9945561.jpg", "994/MuXZ9945562.jpg"],
      ["994/Vdhq9945563.jpg", "994/idyL9945564.jpg"],
      ["994/Keip9945565.jpg", "994/IFUJ9945566.jpg"],
      ["994/eowE9945567.jpg", "994/OGZw9945568.jpg"],
      ["994/rCNR9945569.jpg", "994/lRFe9945570.jpg"],
      ["994/LXhZ9945571.jpg", "994/yuTh9945572.jpg"],
      ["994/KWCE9945573.jpg", "994/iRWP9945574.jpg"],
      ["994/NJWW9945576.jpg", "994/MWyD9945577.jpg"],
      ["994/wNsP9945578.jpg", "994/yjKl9945579.jpg"],
      ["994/ocEk9945580.jpg", "994/Kqub9945581.jpg"],
      ["994/ORUd9945582.jpg", "994/EQRh9945583.jpg"],
      ["994/tMBc9945584.jpg", "994/wjYb9945585.jpg"],
      ["994/sYCX9945586.jpg", "994/ecAg9945587.jpg"],
      ["994/zHWx9945588.jpg", "994/VIwH9945589.jpg"],
    ],
  },
  {
    slug: "latest",
    titleKey: "photos.latest",
    siteUrl: "https://www.jewishsbh.com/templates/photogallery_cdo/aid/7531352/jewish/Latest-photos.htm",
    photos: [
      ["1387/FBsH13879568.jpg", "1387/CGGJ13879569.jpg"],
      ["1387/EngE13879570.jpg", "1387/vgLP13879571.jpg"],
      ["1387/hEAV13879572.jpg", "1387/TuIW13879573.jpg"],
      ["1387/REUG13879574.jpg", "1387/rJlH13879575.jpg"],
      ["1387/ATyg13879576.jpg", "1387/XGPB13879577.jpg"],
      ["1387/SUwI13879578.jpg", "1387/FNEx13879579.jpg"],
    ],
  },
];

export const imageUrl = (path: string) => BASE + path;
