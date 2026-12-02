(() => {
  const list = (items) => items.length ? `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : '<p class="pdf-empty">Not specified.</p>';
  const sourceLine = (credit, source) => {
    if (!credit) return "";
    const url = safeSource(source);
    return `<small class="pdf-photo-credit">Photo: ${escapeHtml(credit)}${url ? ` · <a href="${escapeHtml(url)}">source</a>` : ""}</small>`;
  };
  const safeSource = (value) => {
    if (typeof value !== "string" || !value.trim()) return "";
    try { const url = new URL(value, location.href); return url.protocol === "https:" ? url.href : ""; }
    catch { return ""; }
  };

  window.renderPreview = function renderContentFlowingPreview() {
    const quote = calc();
    const settings = getSettings();
    const agency = settings.agency || "Prime Holidays";
    const email = settings.email || "ops.pts@outlook.com";
    const phone = settings.phone || "+9039920533";
    const logo = "tripquote-assets/prime_holidays_logo_transparent.png";
    const durationNights = quote.start && quote.end
      ? Math.max(0, Math.round((Date.parse(quote.end + "T00:00:00Z") - Date.parse(quote.start + "T00:00:00Z")) / 86400000))
      : cities.reduce((sum, city) => sum + (+city.nights || 0), 0);
    const durationDays = durationNights + 1;
    const dates = quote.start && quote.end ? `${fmtDate(quote.start)} – ${fmtDate(quote.end)}` : "To be confirmed";
    const travelers = [`${quote.adults} ${quote.adults === 1 ? "adult" : "adults"}`];
    if (quote.children) travelers.push(`${quote.children} ${quote.children === 1 ? "child" : "children"} · age ${quote.age || "not set"}`);
    if (quote.infants) travelers.push(`${quote.infants} ${quote.infants === 1 ? "infant" : "infants"} · ${quote.infantAgeMonths} months`);
    const travelersText = travelers.join(" · ");
    const destinationDetails = quote.destinationInfo.trim() || `A ${durationDays}-day journey through ${quote.country || "your destination"}, including the selected stays and experiences below.`;
    const weatherDetails = quote.weatherInfo.trim() || `Seasonal conditions vary across ${quote.country || "the destination"}. Check the local forecast closer to departure and pack for the planned activities.`;
    const hotelCards = cities.map((city, index) => {
      const hotel = city.hotels?.[selected[index] || 0];
      if (!hotel) return "";
      const stayNights = +city.nights || 0;
      const inclusions = String(hotel[2] || "").split("·").map((item) => item.trim()).filter(Boolean);
      return `<article class="flow-hotel"><div class="flow-hotel-photo">${quotePhoto(hotel[4], hotel[6], hotel[0])}${sourceLine(hotel[7], hotel[8])}</div><div class="flow-hotel-info"><span class="flow-kicker">Selected stay</span><h3>${quoteEscape(city.name)} · ${stayNights} ${stayNights === 1 ? "night" : "nights"}</h3><b>${quoteEscape(hotel[0])}</b><div class="flow-stars">${quoteEscape(hotel[3] || "")}</div>${inclusions.length ? list(inclusions) : ""}</div><div class="flow-hotel-price"><small>PER NIGHT</small><b>${money(+hotel[1] || 0)}</b><small>${money((+hotel[1] || 0) * stayNights)} total stay</small></div></article>`;
    }).join("");
    const itinerary = [...document.querySelectorAll("#itinerary .day")].map((day, index) => {
      const text = day.querySelector(".daydesc").value.trim();
      const heading = text.split(":")[0] || `Day ${index + 1}`;
      const cost = +day.querySelector(".day-cost").value || 0;
      const photo = day.dataset.photo || "";
      return `<article class="flow-day"><div class="flow-day-number">${index + 1}</div><div class="flow-day-copy"><h3>${quoteEscape(heading)}</h3><p>${quoteEscape(text)}</p>${cost ? `<small>Activities and experiences · ${money(cost)}</small>` : ""}</div>${photo ? `<div class="flow-day-photo">${quotePhoto(photo, -1, heading)}${sourceLine(day.dataset.credit, day.dataset.source)}</div>` : ""}</article>`;
    }).join("");
    const includes = quoteLines("includes");
    const excludes = quoteLines("excludes");
    const travelInfo = quoteLines("travelInfo");
    const terms = quoteLines("terms");
    const notes = quoteLines("notes");
    const validity = document.querySelector("#validTill").value ? fmtDate(document.querySelector("#validTill").value) : "To be confirmed";
    const coverPhoto = destinationPhoto ? quotePhoto(destinationPhoto, destinationPhotoIndex, quote.country + " destination") : "<div class=\"flow-cover-placeholder\">A journey planned around you</div>";
    const coverCredit = destinationPhotoCredit ? sourceLine(destinationPhotoCredit, destinationPhotoSource) : "";
    const priceRows = `<div><span>Per adult</span><b>${money(quote.perAdult)}</b></div>${quote.includeChildCharge ? `<div><span>Per child · age ${quoteEscape(quote.age)}</span><b>${money(quote.perChild)}</b></div>` : ""}${quote.includeInfantCharge ? `<div><span>Per infant · ${quoteEscape(quote.infantAgeMonths)} months</span><b>${money(quote.perInfant)}</b></div>` : ""}`;

    document.querySelector("#paper").innerHTML = `<div class="pdf-flow">
      <section class="flow-cover"><header class="flow-cover-head"><img src="${logo}" alt="${quoteEscape(agency)}"><div><span>TRAVEL PROPOSAL</span><b>${quoteEscape(quote.quoteNumber)}</b></div></header><div class="flow-cover-image">${coverPhoto}${coverCredit}</div><div class="flow-cover-title"><small>YOUR JOURNEY TO</small><h1>${quoteEscape(quote.country || "Your destination")}</h1><h2>${quoteEscape(quote.title || "A thoughtfully planned journey")}</h2><p>Prepared with care for <strong>${quoteEscape(quote.traveler || "Our valued guest")}</strong></p></div><div class="flow-cover-facts"><div><small>TRAVEL DATES</small><b>${quoteEscape(dates)}</b></div><div><small>DURATION</small><b>${durationDays} days · ${durationNights} nights</b></div><div><small>TRAVELLERS</small><b>${quoteEscape(travelersText)}</b></div><div><small>VALID UNTIL</small><b>${quoteEscape(validity)}</b></div></div><div class="flow-cover-notes"><section><h3>About this journey</h3><p>${quoteEscape(destinationDetails)}</p></section><section><h3>Destination &amp; weather</h3><p>${quoteEscape(weatherDetails)}</p></section></div></section>
      <header class="flow-document-head"><img src="${logo}" alt="${quoteEscape(agency)}"><div><span>QUOTATION</span><b>${quoteEscape(quote.quoteNumber)}</b></div></header>
      <section class="flow-section"><div class="flow-section-heading"><span>01</span><div><small>YOUR ACCOMMODATION</small><h2>Selected stays</h2></div></div><div class="flow-route-summary"><b>${quoteEscape(quote.country || "Destination")}</b><span>${cities.map((city) => quoteEscape(city.name)).join(" → ")}</span><span>${quoteEscape(dates)}</span></div>${hotelCards || '<p class="pdf-empty">Accommodation to be confirmed.</p>'}</section>
      ${itinerary ? `<section class="flow-section"><div class="flow-section-heading"><span>02</span><div><small>MADE FOR YOUR TRIP</small><h2>Day-by-day itinerary</h2></div></div><div class="flow-itinerary">${itinerary}</div></section>` : ""}
      <section class="flow-section"><div class="flow-section-heading"><span>${itinerary ? "03" : "02"}</span><div><small>YOUR PACKAGE</small><h2>Price summary</h2></div></div><div class="flow-price-summary"><div class="flow-total"><small>TOTAL FOR ALL TRAVELLERS</small><b>${money(quote.total)}</b></div><div class="flow-per-person">${priceRows}</div></div></section>
      <section class="flow-section"><div class="flow-section-heading"><span>·</span><div><small>THE DETAILS</small><h2>Included and excluded</h2></div></div><div class="flow-columns"><section><h3>Included</h3>${list(includes)}</section><section><h3>Not included</h3>${list(excludes)}</section></div></section>
      ${travelInfo.length ? `<section class="flow-section"><h2>Important travel information</h2>${list(travelInfo)}</section>` : ""}
      ${terms.length ? `<section class="flow-section"><h2>Terms &amp; conditions</h2>${list(terms)}</section>` : ""}
      ${notes.length ? `<section class="flow-section flow-guest-note"><h2>A note for you</h2>${list(notes)}</section>` : ""}
      <section class="flow-final-contact"><div><small>WE LOOK FORWARD TO HELPING YOU TRAVEL</small><h2>Let’s make it unforgettable</h2><p>${quoteEscape(settings.consultant || "Your Travel Consultant")}</p></div><div><b>${quoteEscape(agency)}</b><span>${quoteEscape(phone)}</span><span>${quoteEscape(email)}</span></div><small class="flow-signature">Client signature &amp; date: ____________________</small><footer class="flow-final-footer">${quoteEscape(agency)} · ${quoteEscape(quote.quoteNumber)} · ${quoteEscape(email)} · ${quoteEscape(phone)}</footer></section>
    </div>`;
  };
})();
