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
  document.title = "OpenMind | Smarter NSCT preparation and practice";
  var icon = document.querySelector('link[rel="icon"]');
  if (icon) icon.href = "/brand/openmind-favicon.svg";
  var navLinks = document.querySelector(".links");
  if (navLinks && !navLinks.querySelector('a[href="/exams"]')) { var examsLink = document.createElement("a"); examsLink.href = "/exams"; examsLink.textContent = "Exams"; navLinks.appendChild(examsLink); }
  var description = document.querySelector('meta[name="description"]');
  if (description) description.content = "OpenMind helps students prepare for the National Skills Competency Test with focused practice, progress tracking, study rewards, and learning support.";
  var heroCopy = document.querySelector(".hero-copy p");
  if (heroCopy) heroCopy.textContent = "OpenMind helps students prepare for the National Skills Competency Test with focused practice, clear explanations, progress tracking, and motivating study rewards.";
  var faq = document.querySelectorAll(".faq-list details");
  if (faq[0]) { var firstQuestion = faq[0].querySelector("summary"); var firstAnswer = faq[0].querySelector("p"); if (firstQuestion) firstQuestion.firstChild.textContent = "What is OpenMind?"; if (firstAnswer) firstAnswer.textContent = "OpenMind is a learning and practice platform for NSCT preparation, with focused questions, explanations, progress insights, study rewards, and AI learning support."; }
  var canonical = document.querySelector('link[rel="canonical"]') || document.createElement("link"); canonical.rel = "canonical"; canonical.href = window.location.origin + window.location.pathname; if (!canonical.parentNode) document.head.appendChild(canonical);
  [{ property: "og:title", content: "OpenMind | Smarter NSCT preparation and practice" }, { property: "og:description", content: "Focused NSCT practice, progress tracking, study rewards, and learning support with OpenMind." }, { property: "og:type", content: "website" }, { property: "og:image", content: "/brand/openmind-logo.svg" }, { name: "twitter:card", content: "summary" }, { name: "twitter:title", content: "OpenMind | Smarter NSCT preparation and practice" }, { name: "twitter:description", content: "Focused NSCT practice, progress tracking, study rewards, and learning support with OpenMind." }].forEach(function (item) { var selector = item.property ? 'meta[property="' + item.property + '"]' : 'meta[name="' + item.name + '"]'; var meta = document.querySelector(selector) || document.createElement("meta"); if (item.property) meta.setAttribute("property", item.property); else meta.name = item.name; meta.content = item.content; if (!meta.parentNode) document.head.appendChild(meta); });
  var structuredData = { "@context": "https://schema.org", "@graph": [{ "@type": "Organization", name: "OpenMind", logo: "/brand/openmind-logo.svg" }, { "@type": "WebSite", name: "OpenMind", description: "Learning, practice, progress, and study momentum in one place.", potentialAction: { "@type": "SearchAction", target: "/friends?q={search_term_string}", "query-input": "required name=search_term_string" } }, { "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: "What is OpenMind?", acceptedAnswer: { "@type": "Answer", text: "OpenMind is a learning and practice platform that helps students prepare, track progress, and build consistent study habits." } }, { "@type": "Question", name: "How does OpenMind help students?", acceptedAnswer: { "@type": "Answer", text: "OpenMind combines focused practice, explanations, progress insights, study rewards, and a private Study Circle." } }] }] };
  var schema = document.createElement("script"); schema.type = "application/ld+json"; schema.textContent = JSON.stringify(structuredData); document.head.appendChild(schema);
})();
