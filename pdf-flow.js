(() => {
  "use strict";

  const LOGO_SRC = "/tripquote-assets/prime_holidays_logo_transparent.png";
  const paper = document.querySelector("#paper");
  const modal = document.querySelector("#modal");
  let renderVersion = 0;
  let layoutPromise = Promise.resolve();

  const esc = (value) => quoteEscape(value ?? "");
  const lines = (value) => String(value || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  const moneyText = (value) => money(Number(value) || 0);
  const pageFooterText = (settings, quoteNumber) => `${settings.agency || "Prime Holidays"}${settings.email ? ` · ${settings.email}` : ""}${settings.phone ? ` · ${settings.phone}` : ""}`;
  const safeSource = (value) => {
    try {
      const url = new URL(value, location.href);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  };

  function splitLongText(value, limit = 440) {
    const text = String(value || "").trim();
    if (!text) return [];
    const chunks = [];
    let current = "";
    for (const sourceWord of text.split(/\s+/)) {
      const words = sourceWord.length > limit
        ? sourceWord.match(new RegExp(`.{1,${limit}}`, "g")) || [sourceWord]
        : [sourceWord];
      for (const word of words) {
        const next = current ? `${current} ${word}` : word;
        if (next.length > limit && current) {
          chunks.push(current);
          current = word;
        } else current = next;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function photoMarkup(src, index, alt, className) {
    if (!src) return "";
    const safeAlt = esc(alt || "Travel photograph");
    if (Number(index) >= 0) {
      const position = cropPosition(Number(index));
      return `<div class="${className} photo-crop" role="img" aria-label="${safeAlt}" style="background-image:url('${esc(src)}');background-position:${position};background-size:200% 200%"></div>`;
    }
    return `<img class="${className}" src="${esc(src)}" alt="${safeAlt}" decoding="async">`;
  }

  function creditMarkup(credit, source) {
    if (!credit) return "";
    const href = safeSource(source);
    return `<small class="photo-credit">Photo: ${esc(credit)}${href ? ` · <a href="${esc(href)}" target="_blank" rel="noopener">source</a>` : ""}</small>`;
  }

  function buildModel() {
    const c = calc();
    const settings = getSettings() || {};
    const agency = settings.agency || "Prime Holidays";
    const email = settings.email || "ops.pts@outlook.com";
    const phone = settings.phone || "+9039920533";
    const consultant = settings.consultant || "Your Travel Consultant";
    const website = settings.web || settings.website || "";
    const destination = c.country || "Your destination";
    const route = cities.map((city) => city.name).filter(Boolean);
    const nightsFromDates = c.start && c.end
      ? Math.max(0, Math.round((Date.parse(`${c.end}T00:00:00Z`) - Date.parse(`${c.start}T00:00:00Z`)) / 86400000))
      : null;
    const durationNights = nightsFromDates ?? cities.reduce((sum, city) => sum + (Number(city.nights) || 0), 0);
    const durationDays = durationNights + 1;
    const dateRange = c.start && c.end ? `${fmtDate(c.start)} – ${fmtDate(c.end)}` : "Travel dates to be confirmed";
    const travelerParts = [`${c.adults} ${c.adults === 1 ? "Adult" : "Adults"}`];
    if (c.children) travelerParts.push(`${c.children} ${c.children === 1 ? "Child" : "Children"}${c.age ? ` (${c.age})` : ""}`);
    if (c.infants) travelerParts.push(`${c.infants} ${c.infants === 1 ? "Infant" : "Infants"} (${c.infantAgeMonths} mo)`);
    const validTill = document.querySelector("#validTill")?.value;
    const issueDate = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

    const stays = cities.map((city, index) => {
      const hotel = city.hotels?.[selected[index] ?? 0];
      if (!hotel) return null;
      return {
        city: city.name || "Stay",
        nights: Number(city.nights) || 0,
        hotel,
        features: String(hotel[2] || "").split(/[·\n]/).map((item) => item.trim()).filter(Boolean),
      };
    }).filter(Boolean);

    const days = [...document.querySelectorAll("#itinerary .day")].map((day, index) => {
      const raw = day.querySelector(".daydesc")?.value?.trim() || "";
      if (!raw) return null;
      const separator = raw.indexOf(":");
      const title = separator > 0 ? raw.slice(0, separator).trim() : `Day ${index + 1}`;
      const description = separator > 0 ? raw.slice(separator + 1).trim() : raw;
      return {
        number: index + 1,
        title,
        description,
        cost: Number(day.querySelector(".day-cost")?.value) || 0,
        photo: day.dataset.photo || "",
        photoIndex: Number.isInteger(Number(day.dataset.photoIndex)) ? Number(day.dataset.photoIndex) : -1,
        credit: day.dataset.credit || "",
        source: day.dataset.source || "",
      };
    }).filter(Boolean);

    return {
      quoteNumber: c.quoteNumber || "",
      title: c.title || "A thoughtfully planned journey",
      destination,
      destinationTitle: destination.split(",")[0],
      route,
      traveler: c.traveler || "Our valued guest",
      travelerLine: travelerParts.join(" · "),
      dateRange,
      durationNights,
      durationDays,
      validTill: validTill ? fmtDate(validTill) : "To be confirmed",
      issueDate,
      currency: c.currency || document.querySelector("#currency")?.value || "INR",
      total: c.total,
      perAdult: c.perAdult,
      perChild: c.perChild,
      perInfant: c.perInfant,
      includeChildCharge: c.includeChildCharge,
      includeInfantCharge: c.includeInfantCharge,
      childAge: c.age,
      infantAgeMonths: c.infantAgeMonths,
      stays,
      days,
      includes: lines(document.querySelector("#includes")?.value),
      excludes: lines(document.querySelector("#excludes")?.value),
      destinationInfo: lines(c.destinationInfo),
      weatherInfo: lines(c.weatherInfo),
      travelInfo: lines(document.querySelector("#travelInfo")?.value),
      terms: lines(document.querySelector("#terms")?.value),
      notes: lines(document.querySelector("#notes")?.value),
      destinationPhoto: typeof destinationPhoto !== "undefined" ? destinationPhoto : "",
      destinationPhotoIndex: typeof destinationPhotoIndex !== "undefined" ? destinationPhotoIndex : -1,
      destinationPhotoCredit: typeof destinationPhotoCredit !== "undefined" ? destinationPhotoCredit : "",
      destinationPhotoSource: typeof destinationPhotoSource !== "undefined" ? destinationPhotoSource : "",
      agency,
      email,
      phone,
      consultant,
      website,
    };
  }

  function coverMarkup(model) {
    const image = photoMarkup(model.destinationPhoto, model.destinationPhotoIndex, `${model.destinationTitle} destination`, "cover-image-media");
    const coverClass = image ? "cover-page has-destination-photo" : "cover-page no-destination-photo";
    return `<section class="quote-page ${coverClass}">
      <div class="cover-top">
        <img class="brand-logo" src="${LOGO_SRC}" alt="Prime Holidays">
        <div class="cover-reference"><span>TRAVEL PROPOSAL</span><b>${esc(model.quoteNumber)}</b></div>
      </div>
      ${image ? `<div class="cover-image">${image}${creditMarkup(model.destinationPhotoCredit, model.destinationPhotoSource)}</div>` : `<div class="cover-art" aria-hidden="true"></div>`}
      <div class="cover-title">
        <div class="cover-script">Your journey to</div>
        <h1>${esc(model.destinationTitle)}</h1>
        <div class="cover-subtitle">${esc(model.title)}</div>
        <div class="cover-recipient">Prepared exclusively for <b>${esc(model.traveler)}</b></div>
        ${model.route.length ? `<div class="cover-route">${esc(model.route.join(" · "))}</div>` : ""}
      </div>
      <div class="cover-meta">
        <div><b>Travel dates</b><span>${esc(model.dateRange)}</span></div>
        <div><b>Duration</b><span>${model.durationNights} Nights / ${model.durationDays} Days</span></div>
        <div><b>Travellers</b><span>${esc(model.travelerLine)}</span></div>
        <div><b>Valid until</b><span>${esc(model.validTill)}</span></div>
      </div>
    </section>`;
  }

  function makePage(model, kicker, title) {
    const page = document.createElement("section");
    page.className = "quote-page content-page";
    page.innerHTML = `<div class="page-content">
      <header class="page-header"><img class="brand-logo" src="${LOGO_SRC}" alt="Prime Holidays"><div class="page-reference"><span>QUOTATION</span><b>${esc(model.quoteNumber)}</b></div></header>
      <div class="page-kicker">${esc(kicker)}</div><h2>${esc(title)}</h2>
      <div class="page-body"></div>
    </div><footer class="page-footer"><span>${esc(pageFooterText(model, model.quoteNumber))}</span><span class="page-count"></span></footer>`;
    paper.appendChild(page);
    return { page, content: page.querySelector(".page-content"), body: page.querySelector(".page-body") };
  }

  function fits(page) {
    return page.content.scrollHeight <= page.content.clientHeight + 1.5
      && page.content.scrollWidth <= page.content.clientWidth + 1.5;
  }

  function appendHtml(page, html) {
    const node = document.createElement("div");
    node.className = "flow-block";
    node.innerHTML = html;
    page.body.appendChild(node);
    if (fits(page)) return true;
    node.remove();
    return false;
  }

  function stayCardMarkup(stay) {
    const hotel = stay.hotel;
    const image = photoMarkup(hotel[4], Number(hotel[6]) >= 0 ? Number(hotel[6]) : -1, hotel[0], "stay-photo-media");
    const stars = hotel[3] || "";
    return `<article class="stay-card ${image ? "has-photo" : "no-photo"}">
      ${image ? `<div class="stay-photo">${image}${creditMarkup(hotel[7], hotel[8])}</div>` : ""}
      <div class="stay-copy"><span class="stay-label">${esc(stay.city)} · ${stay.nights} ${stay.nights === 1 ? "night" : "nights"}</span>
        <h3>${esc(hotel[0] || "Selected hotel")}</h3>${stars ? `<div class="stay-stars">${esc(stars)}</div>` : ""}
        ${stay.features.length ? `<ul class="stay-features">${stay.features.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : ""}
      </div>
      <div class="stay-price"><small>PER NIGHT</small><strong>${moneyText(hotel[1])}</strong><small>${moneyText((Number(hotel[1]) || 0) * stay.nights)} total stay</small></div>
    </article>`;
  }

  function metaMarkup(model) {
    return `<div class="stay-summary">
      <div><b>DESTINATION</b><span>${esc(model.destination)}${model.route.length ? ` · ${esc(model.route.join(" · "))}` : ""}</span></div>
      <div><b>TRAVEL DATES</b><span>${esc(model.dateRange)}</span></div>
      <div><b>TRAVELLERS</b><span>${esc(model.travelerLine)}</span></div>
      <div><b>ISSUED</b><span>${esc(model.issueDate)}</span></div>
    </div>`;
  }

  function priceMarkup(model) {
    return `<div class="price-summary">
      <div class="price-total"><span>TOTAL FOR ALL TRAVELLERS</span><strong>${moneyText(model.total)}</strong></div>
      <div class="price-per-person"><div><b>PER ADULT</b><strong>${moneyText(model.perAdult)}</strong></div>
        ${model.includeChildCharge ? `<div><b>PER CHILD${model.childAge ? ` · AGE ${esc(model.childAge)}` : ""}</b><strong>${moneyText(model.perChild)}</strong></div>` : ""}
        ${model.includeInfantCharge ? `<div><b>PER INFANT · ${esc(model.infantAgeMonths)} MONTHS</b><strong>${moneyText(model.perInfant)}</strong></div>` : ""}
      </div>
    </div>`;
  }

  function addStayPages(model) {
    let page = makePage(model, "YOUR STAY", "Choose your stay");
    appendHtml(page, metaMarkup(model));
    if (!model.stays.length) {
      appendHtml(page, `<p class="empty-message">Hotel stays are to be confirmed.</p>`);
    } else {
      for (const stay of model.stays) {
        if (!appendHtml(page, stayCardMarkup(stay))) {
          page = makePage(model, "YOUR STAY · CONTINUED", "Selected stays continued");
          if (!appendHtml(page, stayCardMarkup(stay))) {
            appendHtml(page, `<article class="stay-card stay-card-compact">${stayCardMarkup(stay)}</article>`);
          }
        }
      }
    }
    if (!appendHtml(page, priceMarkup(model))) {
      page = makePage(model, "YOUR PACKAGE", "Price summary");
      appendHtml(page, priceMarkup(model));
    }
  }

  function dayCardMarkup(day, descriptionParts, continuation = false) {
    const image = !continuation ? photoMarkup(day.photo, day.photoIndex, day.title, "day-photo-media") : "";
    const paragraphs = descriptionParts.map((part) => `<p>${esc(part)}</p>`).join("");
    return `<article class="itinerary-card ${image ? "has-photo" : "no-photo"}">
      <div class="day-number">DAY<strong>${day.number}</strong></div>
      <div class="day-copy"><h3>${esc(continuation ? `${day.title} · continued` : day.title)}</h3>${paragraphs}${!continuation && day.cost ? `<small>Activities and experiences · ${moneyText(day.cost)}</small>` : ""}</div>
      ${image ? `<div class="day-photo">${image}${creditMarkup(day.credit, day.source)}</div>` : ""}
    </article>`;
  }

  function addItineraryPages(model) {
    if (!model.days.length) return;
    let page = makePage(model, "DAY BY DAY", "Your itinerary");
    for (const day of model.days) {
      const parts = splitLongText(day.description || "Details to be confirmed.", 420);
      let partIndex = 0;
      while (partIndex < parts.length) {
        let end = Math.min(parts.length, partIndex + 4);
        let placed = false;
        while (end > partIndex) {
          const html = dayCardMarkup(day, parts.slice(partIndex, end), partIndex > 0);
          if (appendHtml(page, html)) {
            partIndex = end;
            placed = true;
            break;
          }
          end -= 1;
        }
        if (!placed) {
          page = makePage(model, "DAY BY DAY · CONTINUED", "Your itinerary continued");
          const html = dayCardMarkup(day, [parts[partIndex]], partIndex > 0);
          if (appendHtml(page, html)) partIndex += 1;
          else partIndex = parts.length;
        }
      }
    }
  }

  function detailHeading(title, continuation = false) {
    return `<h3 class="detail-heading">${esc(title)}${continuation ? " · continued" : ""}</h3>`;
  }

  function newDetailsPage(model, continuation = true) {
    return makePage(model, continuation ? "THE DETAILS · CONTINUED" : "THE DETAILS", continuation ? "More travel information" : "Before you travel");
  }

  function addComparisonPages(model, leftItems, rightItems) {
    if (!leftItems.length && !rightItems.length) return null;
    const leftRows = leftItems.flatMap((item) => splitLongText(item, 180));
    const rightRows = rightItems.flatMap((item) => splitLongText(item, 180));
    const total = Math.max(leftRows.length, rightRows.length);
    let page = makePage(model, "THE DETAILS", "What's included");
    let index = 0;

    while (index < total) {
      const block = document.createElement("div");
      block.className = "detail-columns flow-block";
      block.innerHTML = `<section class="detail-box"><h3>Inclusions</h3><ul class="detail-list left-list"></ul></section><section class="detail-box exclusion-box"><h3>Exclusions</h3><ul class="detail-list right-list"></ul></section>`;
      page.body.appendChild(block);
      const left = block.querySelector(".left-list");
      const right = block.querySelector(".right-list");
      let placed = 0;

      while (index < total) {
        const leftRow = leftRows[index];
        const rightRow = rightRows[index];
        const liLeft = leftRow ? document.createElement("li") : null;
        const liRight = rightRow ? document.createElement("li") : null;
        if (liLeft) { liLeft.textContent = leftRow; left.appendChild(liLeft); }
        if (liRight) { liRight.textContent = rightRow; right.appendChild(liRight); }
        if (!fits(page)) {
          liLeft?.remove();
          liRight?.remove();
          break;
        }
        placed += 1;
        index += 1;
      }

      if (!placed) {
        block.remove();
        page = newDetailsPage(model, true);
        const retry = document.createElement("div");
        retry.className = "detail-columns flow-block";
        retry.innerHTML = `<section class="detail-box"><h3>Inclusions · continued</h3><ul class="detail-list left-list"></ul></section><section class="detail-box exclusion-box"><h3>Exclusions · continued</h3><ul class="detail-list right-list"></ul></section>`;
        page.body.appendChild(retry);
        const l = retry.querySelector(".left-list");
        const r = retry.querySelector(".right-list");
        const leftText = leftRows[index];
        const rightText = rightRows[index];
        if (leftText) { const li = document.createElement("li"); li.textContent = leftText; l.appendChild(li); }
        if (rightText) { const li = document.createElement("li"); li.textContent = rightText; r.appendChild(li); }
        if (fits(page)) index += 1;
        else {
          retry.remove();
          throw new Error("A package detail line could not fit on an empty A4 page.");
        }
      }

      if (index < total) page = newDetailsPage(model, true);
    }
    return page;
  }

  function addTextSections(model, initialPage, title, values, ordered = false) {
    const entries = values.flatMap((value) => splitLongText(value, 420));
    if (!entries.length) return initialPage;
    let page = initialPage || newDetailsPage(model, false);
    let index = 0;
    let continuation = false;
    while (index < entries.length) {
      const section = document.createElement("section");
      section.className = "detail-text-section flow-block";
      section.innerHTML = `${detailHeading(title, continuation)}<div class="detail-text-items"></div>`;
      page.body.appendChild(section);
      const listNode = section.querySelector(".detail-text-items");
      let count = 0;
      while (index < entries.length) {
        const item = document.createElement(ordered ? "div" : "p");
        item.className = ordered ? "detail-list-row" : "detail-paragraph";
        item.textContent = ordered ? `${index + 1}. ${entries[index]}` : entries[index];
        listNode.appendChild(item);
        if (!fits(page)) {
          item.remove();
          break;
        }
        count += 1;
        index += 1;
      }
      if (!count) {
        section.remove();
        page = newDetailsPage(model, true);
        const retry = document.createElement("section");
        retry.className = "detail-text-section flow-block";
        retry.innerHTML = `${detailHeading(title, true)}<div class="detail-text-items"></div>`;
        page.body.appendChild(retry);
        const item = document.createElement(ordered ? "div" : "p");
        item.className = ordered ? "detail-list-row" : "detail-paragraph";
        item.textContent = ordered ? `${index + 1}. ${entries[index]}` : entries[index];
        retry.querySelector(".detail-text-items").appendChild(item);
        if (fits(page)) index += 1;
        else { retry.remove(); index = entries.length; }
      }
      if (index < entries.length) {
        page = newDetailsPage(model, true);
        continuation = true;
      }
    }
    return page;
  }

  function contactMarkup(model) {
    return `<div class="closing-block flow-block">
      <div class="signature-row"><div>Client signature &amp; date</div><div>For ${esc(model.agency)}</div></div>
      <div class="contact-card"><div><div class="contact-script">Let's make it unforgettable</div><div class="contact-consultant">${esc(model.consultant)}</div></div>
        <div class="contact-details">${model.phone ? `${esc(model.phone)}<br>` : ""}${model.email ? `${esc(model.email)}<br>` : ""}${model.website ? esc(model.website) : ""}</div>
      </div>
    </div>`;
  }

  function addDetailsPages(model) {
    const hasInfo = model.includes.length || model.excludes.length || model.destinationInfo.length || model.weatherInfo.length
      || model.travelInfo.length || model.terms.length || model.notes.length;
    let page = null;
    if (model.includes.length || model.excludes.length) page = addComparisonPages(model, model.includes, model.excludes);
    if (model.destinationInfo.length) page = addTextSections(model, page, "About this journey", model.destinationInfo);
    if (model.weatherInfo.length) page = addTextSections(model, page, "Destination & weather", model.weatherInfo);
    if (model.travelInfo.length) page = addTextSections(model, page, "Important travel information", model.travelInfo);
    if (model.terms.length) page = addTextSections(model, page, "Terms & conditions", model.terms, true);
    if (model.notes.length) page = addTextSections(model, page, "Notes for you", model.notes);
    if (!page) page = makePage(model, hasInfo ? "THE DETAILS" : "YOUR TRAVEL PROPOSAL", hasInfo ? "Before you travel" : "Your travel proposal");
    const closing = contactMarkup(model);
    const closingNode = document.createElement("div");
    closingNode.innerHTML = closing;
    const block = closingNode.firstElementChild;
    page.body.appendChild(block);
    if (!fits(page)) {
      block.remove();
      page = makePage(model, hasInfo ? "NEXT STEPS" : "YOUR TRAVEL PROPOSAL", "Let's make it unforgettable");
      appendHtml(page, closing);
    }
  }

  function setPageNumbers(model) {
    const pages = [...paper.querySelectorAll(".quote-page")];
    pages.forEach((page, index) => {
      const footer = page.querySelector(".page-count");
      if (footer) footer.textContent = `${model.quoteNumber ? `${model.quoteNumber} · ` : ""}Page ${index + 1} of ${pages.length}`;
    });
  }

  async function waitForAssets() {
    try { await document.fonts?.ready; } catch { /* system fonts remain available */ }
    const images = [...paper.querySelectorAll("img")];
    await Promise.all(images.map((img) => {
      if (img.complete) return Promise.resolve();
      if (typeof img.decode === "function") return img.decode().catch(() => undefined);
      return new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
      });
    }));
  }

  function renderPreview() {
    const model = buildModel();
    const version = ++renderVersion;
    layoutPromise = new Promise((resolve) => {
      requestAnimationFrame(async () => {
        try {
          if (version !== renderVersion) return resolve();
          paper.innerHTML = coverMarkup(model);
          addStayPages(model);
          addItineraryPages(model);
          addDetailsPages(model);
          await waitForAssets();
          if (version !== renderVersion) return resolve();
          setPageNumbers(model);
        } catch (error) {
          console.error("TripQuote PDF layout failed", error);
          paper.innerHTML = `<section class="quote-page content-page"><div class="page-content"><h2>Quotation preview could not be laid out</h2><p>Please review the quotation details and try again.</p></div></section>`;
        }
        resolve();
      });
    });
    return layoutPromise;
  }

  window.renderPreview = renderPreview;

  // The app opens the modal immediately after calling renderPreview(); the
  // scheduled measurement runs on the next animation frame, once it is visible.

  const nativePrint = window.print.bind(window);
  window.print = function printTripQuoteWhenReady() {
    if (!modal.classList.contains("open")) return nativePrint();
    Promise.resolve(layoutPromise).then(() => new Promise((resolve) => requestAnimationFrame(resolve))).then(() => nativePrint());
  };

})();
