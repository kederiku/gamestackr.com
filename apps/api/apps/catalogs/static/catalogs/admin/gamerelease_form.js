/* Auto-uncheck `is_worldwide` quand l'admin sélectionne :
 * - un groupe de pays via `apply_region_group` (raccourci)
 * - OU un ou plusieurs pays via le filter_horizontal (id_countries_to)
 *
 * Sans cette aide JS, l'utilisateur peut laisser is_worldwide coché par
 * inadvertance et déclencher une collision unique_together côté backend
 * (cf. signal pre_save qui force countries_hash="WW" si is_worldwide=True).
 */
(function () {
  "use strict";

  function uncheckWorldwideIfNeeded(isWorldwideEl, groupEl, countriesToEl) {
    var hasGroup = groupEl && groupEl.value;
    var hasCountries = countriesToEl && countriesToEl.options.length > 0;
    if ((hasGroup || hasCountries) && isWorldwideEl.checked) {
      isWorldwideEl.checked = false;
      // Petit feedback visuel : bordure orange éphémère pour signaler le toggle.
      var label = isWorldwideEl.closest("div");
      if (label) {
        var prev = label.style.outline;
        label.style.outline = "2px solid #f59e0b";
        label.style.outlineOffset = "2px";
        setTimeout(function () {
          label.style.outline = prev || "";
        }, 1200);
      }
    }
  }

  function init() {
    var isWorldwide = document.getElementById("id_is_worldwide");
    if (!isWorldwide) return;

    var groupSelect = document.getElementById("id_apply_region_group");
    var countriesTo = document.getElementById("id_countries_to");

    var sync = function () {
      uncheckWorldwideIfNeeded(isWorldwide, groupSelect, countriesTo);
    };

    if (groupSelect) {
      groupSelect.addEventListener("change", sync);
    }

    if (countriesTo) {
      // SelectFilter de Django ne déclenche pas d'event 'change' standard quand
      // il déplace des options entre les select boxes — on utilise un
      // MutationObserver pour réagir aux ajouts/retraits d'options.
      var observer = new MutationObserver(sync);
      observer.observe(countriesTo, { childList: true });
    }

    // Initial check : couvre le cas où le formulaire est rendu avec déjà des
    // countries en place (édition) et is_worldwide coché par erreur.
    sync();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
