(function () {
  var logo = "/brand/openmind-logo.svg";
  document.querySelectorAll(".brand").forEach(function (brand) {
    brand.textContent = "";
    var image = document.createElement("img");
    image.src = brand.closest("footer") ? "/brand/openmind-logo-dark-background.svg" : logo;
    image.alt = "OpenMind";
    image.width = 142;
    image.height = 36;
    image.style.cssText = "display:block;width:142px;height:auto;object-fit:contain";
    brand.appendChild(image);
  });
  document.querySelectorAll(".loader-brand").forEach(function (brand) {
    brand.textContent = "";
    var image = document.createElement("img");
    image.src = logo;
    image.alt = "OpenMind";
    image.width = 142;
    image.height = 36;
    image.style.cssText = "display:block;width:142px;height:auto;object-fit:contain";
    brand.appendChild(image);
  });
  document.querySelectorAll(".footer-top p").forEach(function (copy) {
    copy.textContent = "A smarter way to prepare.";
  });
  document.title = document.title.replace(/NSCT Prep/gi, "OpenMind");
  var icon = document.querySelector('link[rel="icon"]');
  if (icon) icon.href = "/brand/openmind-favicon.svg";
})();
