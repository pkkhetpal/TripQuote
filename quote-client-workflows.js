(() => {
  let activeRevisionNumber = 0;
  let editingClientId = "";

  document.body.insertAdjacentHTML("beforeend", `
    <div class="nav-modal" id="quoteInformationModal">
      <div class="nav-dialog quote-information-dialog">
        <div class="nav-dialog-head"><div><h2 id="quoteInformationTitle">Quotation information</h2><p id="quoteInformationSubtitle"></p></div><button class="btn" type="button" onclick="closeNavModal('quoteInformationModal')">Close</button></div>
        <div id="quoteInformationBody" class="quote-information-body"></div>
        <div class="actions"><button id="quoteInformationRevisionButton" class="btn primary" type="button">Create revision</button><button class="btn" type="button" onclick="closeNavModal('quoteInformationModal')">Done</button></div>
      </div>
    </div>`);

  const safe = (value) => escapeHtml(value);
  const records = () => JSON.parse(localStorage.getItem("tripquoteQuotes") || "[]");
  const revisionLabel = (quote) => Number(quote?.revisionNumber) > 0 ? `R${Number(quote.revisionNumber)}` : "Original";
  const dateLabel = (value) => value ? new Date(value + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "To be confirmed";
  const quoteTotal = (quote) => {
    const form = quote.form || {};
    const hotels = (quote.cities || []).reduce((sum, city, index) => sum + (+city.hotels?.[quote.selected?.[index] || 0]?.[1] || 0) * (+city.nights || 0), 0);
    const itinerary = (quote.days || []).reduce((sum, day) => sum + (+day.cost || 0), 0);
    const base = hotels + (form.includeExtraBed ? (+form.bedNights || 0) * (+form.bedRate || 0) : 0) + (+form.inclusionCost || 0) + itinerary
      + (form.includeChildCharge ? (+form.children || 0) * (+form.childRate || 0) : 0)
      + (form.includeInfantCharge ? (+form.infants || 0) * (+form.infantRate || 0) : 0);
    const markup = form.markupType === "percent" ? base * (+form.markupValue || 0) / 100 : (+form.markupValue || 0);
    try { return new Intl.NumberFormat("en-IN", { style: "currency", currency: form.currency || "INR", maximumFractionDigits: 0 }).format(base + markup); }
    catch { return Math.round(base + markup).toLocaleString("en-IN") + " " + (form.currency || "INR"); }
  };

  window.renderQuotes = function renderQuotesWithRevisions() {
    const quotes = records();
    const versions = quoteVersions();
    const host = document.querySelector("#quotesList");
    host.innerHTML = quotes.length ? quotes.map((quote) => `<article class="quote-entry"><div><b>${safe(quote.title)}</b><small>${safe(quote.id)} · ${safe(quote.country || "Destination not set")} · ${safe(quote.traveler || "No traveler")} · ${revisionLabel(quote)} · Saved ${new Date(quote.savedAt).toLocaleDateString()}</small></div><div class="actions"><button class="btn soft" type="button" data-id="${safe(quote.id)}" onclick="viewQuoteInformation(this.dataset.id)">View information</button><button class="btn primary" type="button" data-id="${safe(quote.id)}" onclick="createQuoteRevision(this.dataset.id)">Create revision</button><button class="mini" type="button" data-id="${safe(quote.id)}" onclick="showQuoteVersions(this.dataset.id)">Versions (${(versions[quote.id] || []).length})</button><button class="mini" type="button" data-id="${safe(quote.id)}" onclick="removeSavedQuote(this.dataset.id)">Remove</button></div></article>`).join("") : '<p class="note">No saved quotations yet. Use Save draft while building a quote.</p>';
  };

  window.showQuoteVersions = function showQuoteVersionsWithRevisionLabels(id) {
    const versions = quoteVersions()[id] || [];
    const host = document.querySelector("#quotesList");
    host.innerHTML = `<button class="mini" type="button" onclick="openQuotes()">← Back to quotes</button><h3>Revision history · ${safe(id)}</h3>` + (versions.length ? versions.map((quote, index) => `<article class="client-row"><div><b>${revisionLabel(quote)}</b><small>${safe(quote.title)} · ${new Date(quote.versionSavedAt || quote.savedAt).toLocaleString()}</small></div><div class="actions"><button class="btn soft" type="button" data-id="${safe(id)}" data-version="${index}" onclick="viewQuoteInformation(this.dataset.id,Number(this.dataset.version))">View information</button><button class="btn primary" type="button" data-id="${safe(id)}" data-version="${index}" onclick="createQuoteRevision(this.dataset.id,Number(this.dataset.version))">Create revision</button></div></article>`).join("") : '<p class="empty-note">No earlier revisions yet. Create a revision to preserve the saved quotation before editing.</p>');
  };

  window.viewQuoteInformation = function viewQuoteInformation(id, versionIndex) {
    const current = records().find((quote) => quote.id === id);
    const quote = Number.isInteger(versionIndex) ? (quoteVersions()[id] || [])[versionIndex] : current;
    if (!quote) return;
    const form = quote.form || {};
    const citiesSummary = (quote.cities || []).map((city, index) => {
      const hotel = city.hotels?.[quote.selected?.[index] || 0];
      return `<li><b>${safe(city.name)}</b> · ${Number(city.nights || 0)} nights${hotel ? ` · ${safe(hotel[0])}` : ""}</li>`;
    }).join("");
    const days = quote.days || [];
    const travelers = [`${Number(form.adults || 0)} adults`];
    if (+form.children) travelers.push(`${form.children} children · age ${safe(form.age || "not set")}`);
    if (+form.infants) travelers.push(`${form.infants} infants · ${safe(form.infantAgeMonths || 0)} months`);
    document.querySelector("#quoteInformationTitle").textContent = quote.title || "Quotation information";
    document.querySelector("#quoteInformationSubtitle").textContent = `${quote.id} · ${revisionLabel(quote)} · ${Number.isInteger(versionIndex) ? "Saved earlier revision" : "Current saved quotation"}`;
    document.querySelector("#quoteInformationBody").innerHTML = `<div class="quote-info-facts"><div><small>Guest</small><b>${safe(form.traveler || quote.traveler || "Not set")}</b></div><div><small>Destination</small><b>${safe(form.country || quote.country || "Not set")}</b></div><div><small>Travel dates</small><b>${dateLabel(form.start)} – ${dateLabel(form.end)}</b></div><div><small>Travellers</small><b>${safe(travelers.join(" · "))}</b></div><div><small>Quotation total</small><b>${safe(quoteTotal(quote))}</b></div></div><section><h3>City stays</h3>${citiesSummary ? `<ul>${citiesSummary}</ul>` : "<p>No city stays saved.</p>"}</section><section><h3>Day-by-day plan</h3>${days.length ? `<ul>${days.map((day) => `<li>${safe(day.text)}</li>`).join("")}</ul>` : "<p>No day-by-day details saved.</p>"}</section><section><h3>Package notes</h3><p>${safe(form.destinationInfo || "No destination notes saved.")}</p><p>${safe(form.weatherInfo || "No weather notes saved.")}</p></section>`;
    const button = document.querySelector("#quoteInformationRevisionButton");
    button.onclick = () => createQuoteRevision(id, versionIndex);
    document.querySelector("#quoteInformationModal").classList.add("open");
  };

  window.createQuoteRevision = function createQuoteRevision(id, versionIndex) {
    const current = records().find((quote) => quote.id === id);
    const source = Number.isInteger(versionIndex) ? (quoteVersions()[id] || [])[versionIndex] : current;
    if (!current || !source) return;
    const number = Math.max(0, Number(current.revisionNumber) || 0) + 1;
    activeRevisionNumber = number;
    applyQuoteRecord({ ...source, revisionNumber: number, revisionLabel: `R${number}` });
    closeNavModal("quoteInformationModal");
    toast(`Revision R${number} is ready. The saved quotation stays unchanged until you save this revision.`);
  };

  const baseSnapshotQuote = window.snapshotQuote;
  window.snapshotQuote = function snapshotQuoteWithRevisionNumber() {
    const quote = baseSnapshotQuote();
    quote.revisionNumber = activeRevisionNumber;
    quote.revisionLabel = activeRevisionNumber ? `R${activeRevisionNumber}` : "";
    return quote;
  };

  const baseQuoteContent = window.quoteContent;
  window.quoteContent = function quoteContentWithRevisionNumber(quote) {
    return JSON.stringify({ body: baseQuoteContent(quote), revisionNumber: Number(quote?.revisionNumber) || 0 });
  };

  const baseApplyQuoteRecord = window.applyQuoteRecord;
  window.applyQuoteRecord = function applyQuoteRecordWithRevisionNumber(quote) {
    activeRevisionNumber = Math.max(0, Number(quote?.revisionNumber) || 0);
    baseApplyQuoteRecord(quote);
  };

  const baseStartNewQuote = window.startNewQuote;
  window.startNewQuote = function startNewQuoteWithFreshRevision(event) {
    const before = document.querySelector("#quoteNumber").value;
    baseStartNewQuote(event);
    if (document.querySelector("#quoteNumber").value !== before) activeRevisionNumber = 0;
  };

  const baseRenderClients = window.renderClients;
  window.renderClients = function renderClientsWithEditing() {
    baseRenderClients();
    const host = document.querySelector("#clientsList");
    const rows = JSON.parse(localStorage.getItem("tripquoteClients") || "[]");
    const query = bankNorm(document.querySelector("#clientSearch").value);
    const visible = rows.filter((client) => !query || bankNorm([client.name, client.email, client.phone].join(" ")).includes(query));
    host.innerHTML = visible.length ? visible.map((client) => `<article class="client-row"><div><b>${safe(client.name)}</b><small>${safe([client.email, client.phone].filter(Boolean).join(" · "))}</small></div><div class="actions"><button class="btn soft" type="button" data-id="${safe(client.id)}" onclick="useClient(this.dataset.id)">Use in quote</button><button class="btn" type="button" data-id="${safe(client.id)}" onclick="editClient(this.dataset.id)">Edit</button><button class="mini" type="button" data-id="${safe(client.id)}" onclick="removeClient(this.dataset.id)">Remove</button></div></article>`).join("") : '<p class="empty-note">No saved clients yet.</p>';
  };

  window.editClient = function editClient(id) {
    const client = JSON.parse(localStorage.getItem("tripquoteClients") || "[]").find((row) => row.id === id);
    if (!client) return;
    editingClientId = id;
    document.querySelector("#manualClientName").value = client.name || "";
    document.querySelector("#manualClientEmail").value = client.email || "";
    document.querySelector("#manualClientPhone").value = client.phone || "";
    const button = document.querySelector(".client-manual-entry button");
    button.textContent = "Save client changes";
    document.querySelector("#manualClientName").focus();
  };

  window.cancelClientEdit = function cancelClientEdit() {
    editingClientId = "";
    document.querySelector("#manualClientName").value = "";
    document.querySelector("#manualClientEmail").value = "";
    document.querySelector("#manualClientPhone").value = "";
    document.querySelector(".client-manual-entry button").textContent = "＋ Add client";
  };

  window.saveManualClient = function saveOrUpdateManualClient() {
    const name = document.querySelector("#manualClientName").value.trim();
    const email = document.querySelector("#manualClientEmail").value.trim();
    const phone = document.querySelector("#manualClientPhone").value.trim();
    if (!name) { toast("Enter the client name first."); document.querySelector("#manualClientName").focus(); return; }
    const list = JSON.parse(localStorage.getItem("tripquoteClients") || "[]");
    const emailKey = bankNorm(email);
    const phoneKey = String(phone || "").replace(/\D/g, "");
    const duplicate = list.find((row) => row.id !== editingClientId && bankNorm(row.name) === bankNorm(name)
      && ((!emailKey && !phoneKey) || emailKey && bankNorm(row.email) === emailKey || phoneKey && String(row.phone || "").replace(/\D/g, "") === phoneKey));
    if (duplicate) { toast("A client with those contact details is already saved."); return; }
    if (editingClientId) {
      const next = list.map((row) => row.id === editingClientId ? { ...row, name, email, phone, updatedAt: new Date().toISOString() } : row);
      localStorage.setItem("tripquoteClients", JSON.stringify(next));
      cancelClientEdit();
      renderClients();
      toast(name + " updated.");
      return;
    }
    if (window.addClientRecord(name, email, phone)) {
      document.querySelector("#manualClientName").value = "";
      document.querySelector("#manualClientEmail").value = "";
      document.querySelector("#manualClientPhone").value = "";
      document.querySelector("#clientSearch").value = "";
      renderClients();
      toast(name + " saved in Clients.");
    }
  };

  const cancelButton = document.createElement("button");
  cancelButton.className = "btn client-edit-cancel";
  cancelButton.type = "button";
  cancelButton.textContent = "Cancel edit";
  cancelButton.onclick = () => window.cancelClientEdit();
  cancelButton.hidden = true;
  document.querySelector(".client-manual-entry").appendChild(cancelButton);
  const saveButton = document.querySelector(".client-manual-entry button");
  saveButton.onclick = window.saveManualClient;
  const originalEdit = window.editClient;
  window.editClient = function editClientWithCancel(id) {
    originalEdit(id);
    cancelButton.hidden = false;
  };
  const originalCancel = window.cancelClientEdit;
  window.cancelClientEdit = function cancelClientEditWithButton() {
    originalCancel();
    cancelButton.hidden = true;
  };
})();
