(() => {
  const kindLabel = (type) => ({ hotel: "Hotels", tour: "Tours & activities", image: "Images" }[type] || "Other");
  const safeHref = (value) => {
    try {
      const url = new URL(value, location.href);
      return url.protocol === "https:" ? url.href : "";
    } catch { return ""; }
  };
  const sourceMarkup = (credit, source) => {
    if (!credit) return "";
    const href = safeHref(source);
    const label = escapeHtml(credit);
    return `<small class="photo-credit">Photo: ${label}${href ? ` · <a href="${escapeHtml(href)}" target="_blank" rel="noopener">source</a>` : ""}</small>`;
  };

  window.renderDataBank = function renderDataBank() {
    const host = document.querySelector("#dataBankList");
    if (!host) return;
    refreshBankCountryOptions();
    const q = bankNorm(document.querySelector("#dataBankSearch").value);
    const selectedCountry = document.querySelector("#dataBankCountry").value;
    const selectedType = document.querySelector("#dataBankType").value;
    const list = bankRecords.filter((row) => (!selectedCountry || row.country === selectedCountry)
      && (!selectedType || row.type === selectedType)
      && (!q || bankNorm([row.name, row.city, row.country, row.description, row.inclusions].join(" ")).includes(q)));
    const countries = [...new Set(list.map((row) => row.country).filter(Boolean))].sort();
    document.querySelector("#dataBankFolders").innerHTML = countries.length
      ? `<div class="bank-folders">${countries.map((country) => `<button class="mini" type="button" data-country="${escapeHtml(country)}" onclick="selectBankCountryByName(this.dataset.country)">▱ ${escapeHtml(country)} <small>· ${list.filter((row) => row.country === country).length} items</small></button>`).join("")}</div>`
      : '<p class="empty-note">Your country folders will appear here as you save quote details.</p>';

    const targets = bankImageTargetOptions();
    const card = (row) => {
      const isImage = row.type === "image";
      const photo = row.photo
        ? `<img src="${escapeHtml(row.photo)}" alt="${escapeHtml(row.name)}">`
        : `<div class="db-image-empty">${row.type === "hotel" ? "⌂" : row.type === "tour" ? "✦" : "▧"}</div>`;
      const action = isImage
        ? `<select aria-label="Where to use ${escapeHtml(row.name)}" id="bankPhotoTarget-${escapeHtml(row.id)}">${targets.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join("")}</select><button class="btn soft" type="button" data-id="${escapeHtml(row.id)}" onclick="useBankImageFromBank(this.dataset.id)">${dataBankImageTarget.startsWith("hotel:") ? "Use for selected hotel" : dataBankImageTarget.startsWith("day:") ? "Use for selected day" : "Use photo"}</button>`
        : `<button class="btn soft" type="button" data-id="${escapeHtml(row.id)}" onclick="useBankRecord(this.dataset.id)">${row.type === "hotel" ? "Add hotel to quote" : "Add tour to itinerary"}</button>`;
      return `<article class="db-record">${photo}<div class="db-record-body"><span class="tag">${escapeHtml(kindLabel(row.type))}</span><b>${escapeHtml(row.name)}</b><small>${escapeHtml([row.city, row.country].filter(Boolean).join(" · "))}</small>${row.description ? `<p>${escapeHtml(row.description)}</p>` : ""}${row.inclusions ? `<p>${escapeHtml(row.inclusions)}</p>` : ""}${row.defaultPrice ? `<small>Default price · ${money(row.defaultPrice)}</small>` : ""}${sourceMarkup(row.photoCredit, row.photoSource)}<div class="db-actions">${action}<button class="mini" type="button" data-id="${escapeHtml(row.id)}" onclick="removeBankRecord(this.dataset.id)">Remove</button></div></div></article>`;
    };
    const types = ["hotel", "tour", "image"].filter((type) => !selectedType || selectedType === type);
    host.innerHTML = countries.length ? countries.map((country) => {
      const countryRows = list.filter((row) => row.country === country);
      return `<section class="db-country-group"><h3>${escapeHtml(country)}</h3>${types.map((type) => {
        const typedRows = countryRows.filter((row) => row.type === type);
        if (!typedRows.length) return "";
        const cities = [...new Set(typedRows.map((row) => row.city || (type === "image" ? "Country images" : "Unassigned city")))].sort();
        return `<section class="db-type-group"><h4>${escapeHtml(kindLabel(type))}</h4>${cities.map((city) => `<details class="db-city-group" open><summary>${escapeHtml(city)} <small>· ${typedRows.filter((row) => (row.city || (type === "image" ? "Country images" : "Unassigned city")) === city).length}</small></summary><div class="data-bank-grid">${typedRows.filter((row) => (row.city || (type === "image" ? "Country images" : "Unassigned city")) === city).map(card).join("")}</div></details>`).join("")}`;
      }).join("")}</section>`;
    }).join("") : '<p class="empty-note">No matching Data Bank entries.</p>';
    if (dataBankImageTarget) document.querySelectorAll('[id^="bankPhotoTarget-"]').forEach((select) => {
      if ([...select.options].some((option) => option.value === dataBankImageTarget)) select.value = dataBankImageTarget;
    });
  };

  window.selectBankCountryByName = function selectBankCountryByName(country) {
    document.querySelector("#dataBankCountry").value = country;
    renderDataBank();
  };

  window.uploadCountryPhoto = async function uploadCountryPhoto(event) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const country = prompt("Country folder for this image:", document.querySelector("#country").value.trim());
    if (!country) { input.value = ""; return; }
    const name = prompt("Image name or place:");
    if (!name) { input.value = ""; return; }
    const photoCredit = prompt("Photographer or source credit (optional):", "") || "";
    const photoSource = prompt("Source page URL (optional):", "") || "";
    const record = { type: "image", country: country.trim(), city: "", name: name.trim(), description: "Manually uploaded country image", inclusions: "", photo: "", photoCredit: photoCredit.trim(), photoSource: photoSource.trim(), defaultPrice: 0 };
    if (bankDuplicate(record)) { toast("A matching image already exists in this country folder. Duplicate not saved."); input.value = ""; return; }
    optimizeImage(file, async (dataUrl) => {
      try {
        const photo = await uploadImageToCloud(dataUrl, country.trim());
        if (!photo) return;
        record.photo = photo;
        if (addBankRecord(record)) { renderDataBank(); toast("Manual image saved in the " + country + " Data Bank folder."); }
        else toast("A matching Data Bank item already exists; this image was not added.");
      } finally { input.value = ""; }
    });
  };

  const originalUseBankImage = window.useBankImage;
  window.useBankImage = function useBankImageWithCredit(id, target) {
    originalUseBankImage(id, target);
    const row = bankRecords.find((item) => item.id === id && item.type === "image");
    if (!row) return;
    if (target === "destination") {
      destinationPhotoCredit = row.photoCredit || "";
      destinationPhotoSource = row.photoSource || "";
    } else if (target.startsWith("hotel:")) {
      const [, ci, hi] = target.split(":");
      const hotel = cities[Number(ci)]?.hotels?.[Number(hi)];
      if (hotel) { hotel[7] = row.photoCredit || ""; hotel[8] = row.photoSource || ""; }
    } else if (target.startsWith("day:")) {
      const day = document.querySelectorAll("#itinerary .day")[Number(target.split(":")[1])];
      if (day) { day.dataset.credit = row.photoCredit || ""; day.dataset.source = row.photoSource || ""; }
    }
  };

  const originalUseBankRecord = window.useBankRecord;
  window.useBankRecord = function useBankRecordWithPhotoCredit(id) {
    originalUseBankRecord(id);
    const record = bankRecords.find((item) => item.id === id && item.type === "hotel");
    if (!record) return;
    const city = cities.find((item) => bankNorm(item.name) === bankNorm(record.city));
    const hotel = city?.hotels.find((item) => bankNorm(item[0]) === bankNorm(record.name));
    if (hotel) { hotel[7] = record.photoCredit || ""; hotel[8] = record.photoSource || ""; }
  };

  const originalSaveHotelToBank = window.saveHotelToBank;
  window.saveHotelToBank = function saveHotelToBankWithoutTemporaryPixabay(ci, hi) {
    const hotel = cities[ci]?.hotels[hi];
    if (!hotel) return originalSaveHotelToBank(ci, hi);
    const country = document.querySelector("#country").value.trim();
    const added = addBankRecord({ type: "hotel", country, city: cities[ci].name, name: String(hotel[0] || "").trim(), description: "", inclusions: hotel[2] || "", photo: persistablePhoto(hotel[4]), photoCredit: hotel[7] || "", photoSource: hotel[8] || "", defaultPrice: +hotel[1] || 0 });
    if (added) { renderDataBank(); toast(hotel[0] + " saved to the Data Bank."); }
  };

  const originalSaveTourToBank = window.saveTourToBank;
  window.saveTourToBank = function saveTourToBankWithoutTemporaryPixabay(index) {
    const day = document.querySelectorAll("#itinerary .day")[index];
    if (!day) return originalSaveTourToBank(index);
    const text = day.querySelector(".daydesc").value.trim();
    const parts = text.split(":");
    const country = document.querySelector("#country").value.trim();
    const city = (parts.length > 1 ? parts[0] : country).trim();
    const name = (parts.length > 1 ? parts.slice(1).join(":") : text).trim();
    if (addBankRecord({ type: "tour", country, city, name, description: text, inclusions: "", photo: persistablePhoto(day.dataset.photo), photoCredit: day.dataset.credit || "", photoSource: day.dataset.source || "", defaultPrice: +day.querySelector(".day-cost").value || 0 })) {
      renderDataBank(); toast(name + " saved to the Data Bank.");
    }
  };

  window.saveQuoteToDataBank = function saveQuoteToDataBankWithPhotoRules() {
    let added = 0;
    let skipped = 0;
    const country = document.querySelector("#country").value.trim();
    cities.forEach((city) => city.hotels.forEach((hotel) => {
      const saved = addBankRecord({ type: "hotel", country, city: city.name, name: String(hotel[0] || "").trim(), description: "", inclusions: hotel[2] || "", photo: persistablePhoto(hotel[4]), photoCredit: hotel[7] || "", photoSource: hotel[8] || "", defaultPrice: +hotel[1] || 0 }, true);
      saved ? added++ : skipped++;
    }));
    document.querySelectorAll("#itinerary .day").forEach((day) => {
      const cost = +day.querySelector(".day-cost").value || 0;
      if (!cost) return;
      const text = day.querySelector(".daydesc").value.trim();
      const parts = text.split(":");
      const city = (parts.length > 1 ? parts[0] : country).trim();
      const name = (parts.length > 1 ? parts.slice(1).join(":") : text).trim();
      const saved = addBankRecord({ type: "tour", country, city, name, description: text, inclusions: "", photo: persistablePhoto(day.dataset.photo), photoCredit: day.dataset.credit || "", photoSource: day.dataset.source || "", defaultPrice: cost }, true);
      saved ? added++ : skipped++;
    });
    if (destinationPhoto && !isTemporaryPixabayPhoto(destinationPhoto)) {
      const saved = addBankRecord({ type: "image", country, city: "", name: country + " destination image", description: "Destination cover photo", inclusions: "", photo: destinationPhoto, photoCredit: destinationPhotoCredit || "", photoSource: destinationPhotoSource || "", defaultPrice: 0 }, true);
      saved ? added++ : skipped++;
    }
    return { added, skipped };
  };

  window.selectPixabayPhoto = function selectPixabayPhoto(index) {
    const hit = window._pixabayHits?.[index];
    const target = photoSearchTarget;
    if (!hit || !target) return;
    const photo = hit.largeImageURL || hit.webformatURL;
    if (!photo) return;
    const credit = `${hit.user || "Pixabay contributor"} via Pixabay`;
    const source = hit.pageURL || "";
    if (target.kind === "destination") {
      destinationPhoto = photo;
      destinationPhotoIndex = -1;
      destinationPhotoCredit = credit;
      destinationPhotoSource = source;
      document.querySelector("#destinationPhotoStatus").textContent = "Temporary high-resolution Pixabay image · not uploaded";
    } else if (target.kind === "hotel") {
      const hotel = cities[target.ci]?.hotels?.[target.hi];
      if (!hotel) return;
      hotel[4] = photo; hotel[6] = -1; hotel[7] = credit; hotel[8] = source;
      renderCities();
    } else if (target.kind === "itinerary") {
      const row = document.querySelectorAll("#itinerary .day")[target.dayIndex];
      if (!row) return;
      row.dataset.photo = photo; row.dataset.credit = credit; row.dataset.source = source;
      const img = row.querySelector(".daythumb"); img.src = photo; img.style.display = "block";
    }
    closeNavModal("photoSearchModal"); refresh();
    toast("Temporary high-resolution Pixabay photo applied. It is not uploaded; save a lasting copy manually in Data Bank.");
  };

  const originalRenderItineraryRows = window.renderItineraryRows;
  window.renderItineraryRows = function renderItineraryRowsWithCredits(rows) {
    const safeRows = rows.map((row) => ({ ...row, text: escapeHtml(row.text), photo: escapeHtml(row.photo) }));
    originalRenderItineraryRows(safeRows);
    document.querySelectorAll("#itinerary .day").forEach((day, index) => {
      day.dataset.credit = rows[index]?.credit || "";
      day.dataset.source = rows[index]?.source || "";
    });
  };

  const originalSnapshotQuote = window.snapshotQuote;
  window.snapshotQuote = function snapshotQuoteWithPhotoReferences() {
    const quote = originalSnapshotQuote();
    quote.destinationPhotoCredit = destinationPhotoCredit || "";
    quote.destinationPhotoSource = destinationPhotoSource || "";
    quote.days = [...document.querySelectorAll("#itinerary .day")].map((day) => ({
      text: day.querySelector(".daydesc").value,
      cost: +day.querySelector(".day-cost").value || 0,
      photo: persistablePhoto(day.dataset.photo),
      credit: day.dataset.credit || "",
      source: day.dataset.source || "",
    }));
    return quote;
  };

  const originalQuoteContent = window.quoteContent;
  window.quoteContent = function quoteContentWithPhotoReferences(quote) {
    return JSON.stringify({ base: originalQuoteContent(quote), destinationPhotoCredit: quote.destinationPhotoCredit || "", destinationPhotoSource: quote.destinationPhotoSource || "", days: (quote.days || []).map((day) => [day.credit || "", day.source || ""]), hotelCredits: (quote.cities || []).flatMap((city) => (city.hotels || []).map((hotel) => [hotel[7] || "", hotel[8] || ""])) });
  };

  const originalApplyQuoteRecord = window.applyQuoteRecord;
  window.applyQuoteRecord = function applyQuoteRecordWithPhotoReferences(quote) {
    originalApplyQuoteRecord(quote);
    destinationPhotoCredit = quote.destinationPhotoCredit || "";
    destinationPhotoSource = quote.destinationPhotoSource || "";
    renderItineraryRows(quote.days || []);
  };

  const originalRenderPreview = window.renderPreview;
  window.renderPreview = function renderPreviewWithPhotoCredits() {
    originalRenderPreview();
    const paper = document.querySelector("#paper");
    const coverPhoto = paper.querySelector(".cover-page .cover-arch");
    if (coverPhoto && destinationPhotoCredit) coverPhoto.insertAdjacentHTML("afterend", sourceMarkup(destinationPhotoCredit, destinationPhotoSource));
    paper.querySelectorAll(".stay-option").forEach((stay, index) => {
      const city = [...cities].find((item) => stay.querySelector("h3")?.textContent.startsWith(item.name + " ·"));
      const hotel = city?.hotels?.[selected[cities.indexOf(city)]];
      if (hotel?.[7]) stay.querySelector(".stay-photo")?.insertAdjacentHTML("beforeend", sourceMarkup(hotel[7], hotel[8]));
    });
    paper.querySelectorAll(".quote-day").forEach((item, index) => {
      const day = document.querySelectorAll("#itinerary .day")[index];
      if (day?.dataset.credit) item.querySelector(".day-photo")?.insertAdjacentHTML("beforeend", sourceMarkup(day.dataset.credit, day.dataset.source));
    });
  };
})();
