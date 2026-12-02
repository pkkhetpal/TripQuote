(() => {
  const esc = (value) => quoteEscape(value ?? "");
  const chunk = (items, size) => {
    const pages = [];
    for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
    return pages.length ? pages : [[]];
  };
  const list = (items, ordered = false) => `<${ordered ? "ol" : "ul"}>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</${ordered ? "ol" : "ul"}>`;

  window.renderPreview = function renderReferenceTemplatePreview() {
    const c = calc();
    const settings = getSettings();
    const agency = settings.agency || "Prime Holidays";
    const email = settings.email || "ops.pts@outlook.com";
    const phone = settings.phone || "+9039920533";
    const consultant = settings.consultant || "Your Travel Consultant";
    const tagline = settings.tagline || (agency === "Prime Holidays" ? "Luxury Simplified" : "");
    const website = settings.web || settings.website || "";
    const destination = c.country || "Your destination";
    const recipient = c.traveler || "Our valued guest";
    const quoteNumber = c.quoteNumber || "";
    const durationNights = c.start && c.end
      ? Math.max(0, Math.round((Date.parse(c.end + "T00:00:00Z") - Date.parse(c.start + "T00:00:00Z")) / 86400000))
      : cities.reduce((sum, city) => sum + (+city.nights || 0), 0);
    const durationDays = durationNights + 1;
    const dateRange = c.start && c.end ? `${fmtDate(c.start)} – ${fmtDate(c.end)}` : "Travel dates to be confirmed";
    const travelers = [`${c.adults} ${c.adults === 1 ? "Adult" : "Adults"}`];
    if (c.children) travelers.push(`${c.children} ${c.children === 1 ? "Child" : "Children"} (${c.age})`);
    if (c.infants) travelers.push(`${c.infants} ${c.infants === 1 ? "Infant" : "Infants"} (${c.infantAgeMonths} mo)`);
    const travelerLine = travelers.join(" · ");
    const route = cities.map((city) => city.name).filter(Boolean).join(" · ");
    const issueDate = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const validDate = document.querySelector("#validTill").value;
    const validUntil = validDate ? fmtDate(validDate) : "To be confirmed";
    const logo = `<div class="logo">${esc(agency)}${tagline ? `<small>${esc(tagline)}</small>` : ""}</div>`;
    const header = () => `<div class="head">${logo}<div class="eyebrow">Quotation · ${esc(quoteNumber)}</div></div>`;
    const footer = (number, total) => `<div class="foot"><span>${esc(agency)}${email ? ` · ${esc(email)}` : ""}${phone ? ` · ${esc(phone)}` : ""}</span><span>${esc(quoteNumber)} · Page ${number} of ${total}</span></div>`;
    const pages = [];

    // Page 1 — cover, following the supplied quotation-template.html structure.
    const heroStyle = typeof coverImageStyle === "function" && destinationPhoto ? coverImageStyle() : "";
    pages.push(`<section class="page cover">
      <div class="top">${logo}<div class="eyebrow">${esc(quoteNumber)}</div></div>
      <div class="arch ph" style="${esc(heroStyle)}"></div>
      <div class="title"><div class="script">Your journey to</div><h1>${esc(destination.split(",")[0])}</h1>${c.title ? `<div class="cover-subtitle">${esc(c.title)}</div>` : ""}<div class="eyebrow" style="margin-top:2mm">Prepared for ${esc(recipient)}</div></div>
      <div class="meta">
        <div><b>Dates</b><span>${esc(dateRange)}</span></div>
        <div><b>Duration</b><span>${durationNights} Nights / ${durationDays} Days</span></div>
        <div><b>Travellers</b><span>${esc(travelerLine)}</span></div>
        <div><b>Valid till</b><span>${esc(validUntil)}</span></div>
      </div>
    </section>`);

    // Page 2 — selected stays and existing quote price breakdown.
    const stays = cities.map((city, index) => {
      const hotel = city.hotels?.[selected[index] || 0];
      if (!hotel) return null;
      return {
        city,
        hotel,
        nights: +city.nights || 0,
        inclusions: String(hotel[2] || "").split("·").map((item) => item.trim()).filter(Boolean),
      };
    }).filter(Boolean);
    const stayPages = chunk(stays, 3);
    stayPages.forEach((group, pageIndex) => {
      const cards = group.map(({ city, hotel, nights }) => {
        const roomFeatures = String(hotel[2] || "").split("·").map((item) => item.trim()).filter(Boolean);
        const photo = quotePhoto(hotel[4], Number.isInteger(hotel[6]) ? hotel[6] : -1, hotel[0]);
        return `<article class="opt">
          <div class="img ph">${photo}</div>
          <div class="body"><span class="badge">Selected stay</span><h3>${esc(city.name)} · ${nights} ${nights === 1 ? "night" : "nights"}</h3>
            <div class="stars">${esc(hotel[3] || "")}</div><div class="room">${esc(hotel[0])}</div>
            <ul>${roomFeatures.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
          </div>
          <div class="price"><small>Per night</small><div class="amt">${money(+hotel[1] || 0)}</div><small>${money((+hotel[1] || 0) * nights)} total stay</small></div>
        </article>`;
      }).join("");
      const lastStayPage = pageIndex === stayPages.length - 1;
      const priceSummary = lastStayPage ? `<div class="sum price-summary">
        <div><b>Total for all travellers</b>${money(c.total)}</div>
        <div><b>Per adult</b>${money(c.perAdult)}</div>
        ${c.includeChildCharge ? `<div><b>Per child · age ${esc(c.age)}</b>${money(c.perChild)}</div>` : ""}
        ${c.includeInfantCharge ? `<div><b>Per infant · ${esc(c.infantAgeMonths)} months</b>${money(c.perInfant)}</div>` : ""}
      </div>` : "";
      pages.push(`<section class="page">${header()}
        <div class="eyebrow">Your options${pageIndex ? " · continued" : ""}</div><h2>${pageIndex ? "Selected stays continued" : "Choose your stay"}</h2>
        <div class="sum"><div><b>Destination</b>${esc(destination)}${route ? ` · ${esc(route)}` : ""}</div><div><b>Travel dates</b>${esc(dateRange)}</div><div><b>Travellers</b>${esc(travelerLine)}</div><div><b>Issued</b>${esc(issueDate)}</div></div>
        ${cards || `<p class="empty-note">Hotel stays are to be confirmed.</p>`}${priceSummary}
      </section>`);
    });

    // Page 3 — day-by-day timeline. A colon separates the user's title and description.
    const itinerary = [...document.querySelectorAll("#itinerary .day")].map((day, index) => {
      const raw = day.querySelector(".daydesc")?.value?.trim() || "";
      if (!raw) return null;
      const separator = raw.indexOf(":");
      const title = separator > 0 ? raw.slice(0, separator).trim() : `Day ${index + 1}`;
      const description = separator > 0 ? raw.slice(separator + 1).trim() : raw;
      const photo = day.dataset.photo || "";
      const photoIndex = Number.isInteger(+day.dataset.photoIndex) ? +day.dataset.photoIndex : -1;
      return { number: index + 1, title, description, cost: +day.querySelector(".day-cost")?.value || 0, photo, photoIndex };
    }).filter(Boolean);
    chunk(itinerary, 5).forEach((group, pageIndex) => {
      if (!group.length) return;
      pages.push(`<section class="page">${header()}<div class="eyebrow">Day by day${pageIndex ? " · continued" : ""}</div><h2>Your itinerary</h2>
        ${group.map((day) => `<div class="day">
          <div class="dn">Day<b>${day.number}</b></div>
          <div><h3>${esc(day.title)}</h3><p>${esc(day.description)}</p>${day.cost ? `<small>Activities and experiences · ${money(day.cost)}</small>` : ""}</div>
          <div class="img ph">${day.photo ? quotePhoto(day.photo, day.photoIndex, day.title) : ""}</div>
        </div>`).join("")}
      </section>`);
    });

    // Page 4 — inclusions, exclusions, travel information, terms and current notes.
    const includes = quoteLines("includes");
    const excludes = quoteLines("excludes");
    const travelInfo = quoteLines("travelInfo");
    const terms = quoteLines("terms");
    const notes = quoteLines("notes");
    const detailCount = Math.max(1,
      Math.ceil(includes.length / 6), Math.ceil(excludes.length / 6),
      Math.ceil(travelInfo.length / 8), Math.ceil(terms.length / 8), Math.ceil(notes.length / 6));
    for (let index = 0; index < detailCount; index++) {
      const inc = includes.slice(index * 6, (index + 1) * 6);
      const exc = excludes.slice(index * 6, (index + 1) * 6);
      const info = travelInfo.slice(index * 8, (index + 1) * 8);
      const tnc = terms.slice(index * 8, (index + 1) * 8);
      const noteItems = notes.slice(index * 6, (index + 1) * 6);
      const last = index === detailCount - 1;
      const columns = inc.length || exc.length ? `<div class="cols">
        ${inc.length ? `<div class="box"><h3>Inclusions</h3>${list(inc)}</div>` : ""}
        ${exc.length ? `<div class="box no"><h3>Exclusions</h3>${list(exc)}</div>` : ""}
      </div>` : "";
      pages.push(`<section class="page">${header()}<div class="eyebrow">The details${index ? " · continued" : ""}</div><h2>${index ? "Travel details" : "What's included"}</h2>
        ${columns}
        ${info.length ? `<div class="sec"><h3>Important travel information</h3>${list(info)}</div>` : ""}
        ${tnc.length ? `<div class="sec"><h3>Terms &amp; conditions</h3>${list(tnc, true)}</div>` : ""}
        ${noteItems.length ? `<div class="sec"><h3>Notes for you</h3>${list(noteItems)}</div>` : ""}
        ${last ? `<div class="sign"><div>Client signature &amp; date</div><div>For ${esc(agency)}</div></div>
        <div class="contact"><div><div class="script">Let's make it unforgettable</div><div class="consultant">${esc(consultant)}</div></div>
        <div class="contact-details">${phone ? `${esc(phone)}<br>` : ""}${email ? `${esc(email)}<br>` : ""}${website ? `${esc(website)}` : ""}</div></div>` : ""}
      </section>`);
    }

    const totalPages = pages.length;
    document.querySelector("#paper").innerHTML = pages.map((page, index) => {
      if (index === 0) return page;
      const close = page.lastIndexOf("</section>");
      return `${page.slice(0, close)}${footer(index + 1, totalPages)}${page.slice(close)}`;
    }).join("");
  };
})();