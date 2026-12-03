/* Build statique Neopure.
   Le contenu éditable (logos clients, galerie, textes) vit dans src/_data/*.json
   et est injecté dans src/index.njk au build → le HTML généré est identique à
   l'ancien index.html écrit à la main (main.js/style.css inchangés).
   css/, js/, assets/ et les fichiers racine sont recopiés tels quels. */
module.exports = function (eleventyConfig) {
  ["assets", "robots.txt", "sitemap.xml", ".pages.yml", "CNAME"].forEach(
    function (p) { eleventyConfig.addPassthroughCopy(p); }
  );
  // Site v2 : pages HTML statiques (issues de la maquette v3), copiées à la racine.
  eleventyConfig.addPassthroughCopy({ pages: "." });

  // Pages CMS enregistre les chemins médias avec un « / » de tête
  // (/assets/clients/x.png). On normalise en chemin relatif quel que soit le
  // format saisi : ça reste correct sous le domaine racine (neopure-studio.fr)
  // comme sous l'ancien sous-chemin /neopure/ (project page GitHub Pages).
  eleventyConfig.addFilter("rel", function (p) {
    return typeof p === "string" ? p.replace(/^\/+/, "") : p;
  });

  return {
    dir: { input: "src", output: "_site", data: "_data" },
    htmlTemplateEngine: "njk",
    templateFormats: ["njk", "html"]
  };
};
