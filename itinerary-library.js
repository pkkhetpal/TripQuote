(() => {
  const PLAN_KEY = "tripquoteItineraryPlans";
  let editingPlanId = "";

  document.body.insertAdjacentHTML("beforeend", `
    <div class="nav-modal" id="itineraryLibraryModal">
      <div class="nav-dialog itinerary-library-dialog">
        <div class="nav-dialog-head"><div><h2>Itinerary plans</h2><p>Reusable routes built from your Data Bank experiences and adapted to this trip’s dates and stops.</p></div><button class="btn" type="button" onclick="closeNavModal('itineraryLibraryModal')">Close</button></div>
        <div class="plan-editor">
          <div class="fields plan-fields">
            <div class="field"><label for="planName">Plan name</label><input id="planName" placeholder="Coastal highlights"></div>
            <div class="field"><label for="planCountry">Country</label><input id="planCountry" placeholder="Country name" oninput="renderItinerarySources()"></div>
            <div class="field full"><label for="planStops">City / stop order</label><input id="planStops" placeholder="Colombo, Kandy, Galle"></div>
          </div>
          <div class="plan-source-head"><div><b>Choose Data Bank experiences</b><small>Plans use these saved places and tours; their images and default costs can be adjusted in the quote.</small></div><input id="planSourceSearch" placeholder="Filter experiences…" oninput="renderItinerarySources()"></div>
          <div id="itineraryPlanSources" class="plan-source-list"></div>
          <div class="actions plan-editor-actions"><button id="saveItineraryPlanButton" class="btn primary" type="button" onclick="saveItineraryPlan()">Save reusable plan</button><button class="btn" type="button" onclick="resetItineraryPlanEditor()">Clear</button></div>
        </div>
        <div class="plan-library-head"><h3>Saved plans</h3><input id="itineraryPlanSearch" placeholder="Search plans…" oninput="renderItineraryPlans()"></div>
        <div id="itineraryPlanList"></div>
      </div>
    </div>`);

  function plans() {
    try { const value = JSON.parse(localStorage.getItem(PLAN_KEY) || "[]"); return Array.isArray(value) ? value : []; }
    catch { return []; }
  }
  const norm = (value) => String(value || "").trim().toLocaleLowerCase();
  const idFor = () => "ITN-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
  const safe = (value) => escapeHtml(value);

  window.openItineraries = function openItineraries() {
    resetItineraryPlanEditor();
    document.querySelector("#itineraryLibraryModal").classList.add("open");
    renderItineraryPlans();
  };

  window.renderItinerarySources = function renderItinerarySources(selectedIds = []) {
    const country = norm(document.querySelector("#planCountry").value);
    const query = norm(document.querySelector("#planSourceSearch").value);
    const selected = new Set(selectedIds);
    document.querySelector("#itineraryPlanSources").innerHTML = bankRecords
      .filter((row) => row.type === "tour" && (!country || norm(row.country) === country)
        && (!query || norm([row.name, row.city, row.country, row.description].join(" ")).includes(query)))
      .map((row) => `<label class="plan-source"><input type="checkbox" value="${safe(row.id)}" ${selected.has(row.id) ? "checked" : ""}><span><b>${safe(row.name)}</b><small>${safe([row.city, row.country].filter(Boolean).join(" · "))}</small></span><span class="plan-source-price">${row.defaultPrice ? money(row.defaultPrice) : "Data Bank tour"}</span></label>`)
      .join("") || '<p class="empty-note">No matching tours yet. Save a tour from a quote or add one to the Data Bank first.</p>';
  };

  window.resetItineraryPlanEditor = function resetItineraryPlanEditor() {
    editingPlanId = "";
    document.querySelector("#planName").value = "";
    document.querySelector("#planCountry").value = document.querySelector("#country").value.trim();
    document.querySelector("#planStops").value = cities.map((row) => row.name).join(", ");
    document.querySelector("#planSourceSearch").value = "";
    document.querySelector("#saveItineraryPlanButton").textContent = "Save reusable plan";
    renderItinerarySources();
  };

  window.renderItineraryPlans = function renderItineraryPlans() {
    const query = norm(document.querySelector("#itineraryPlanSearch")?.value);
    const list = plans().filter((plan) => !query || norm([plan.name, plan.country, ...(plan.stops || []), ...(plan.activities || []).map((row) => row.name)].join(" ")).includes(query));
    document.querySelector("#itineraryPlanList").innerHTML = list.length ? list.map((plan) => `<article class="itinerary-plan-row"><div><b>${safe(plan.name)}</b><small>${safe(plan.country)} · ${safe((plan.stops || []).join(" → "))}</small><small>${(plan.activities || []).length} Data Bank experience${(plan.activities || []).length === 1 ? "" : "s"}</small></div><div class="actions"><button class="btn primary" type="button" data-id="${safe(plan.id)}" onclick="useItineraryPlan(this.dataset.id)">Use for this quote</button><button class="btn soft" type="button" data-id="${safe(plan.id)}" onclick="editItineraryPlan(this.dataset.id)">Edit</button><button class="mini" type="button" data-id="${safe(plan.id)}" onclick="removeItineraryPlan(this.dataset.id)">Remove</button></div></article>`).join("") : '<p class="empty-note">No saved itinerary plans yet. Add tours to the Data Bank, then save a reusable plan here.</p>';
  };

  window.saveItineraryPlan = function saveItineraryPlan() {
    const name = document.querySelector("#planName").value.trim();
    const country = document.querySelector("#planCountry").value.trim();
    const stops = document.querySelector("#planStops").value.split(",").map((value) => value.trim()).filter(Boolean);
    const selectedIds = [...document.querySelectorAll("#itineraryPlanSources input:checked")].map((input) => input.value);
    const activities = bankRecords.filter((row) => selectedIds.includes(row.id) && row.type === "tour").map((row) => ({ id: row.id, name: row.name, city: row.city || "", description: row.description || "", photo: row.photo || "", photoCredit: row.photoCredit || "", photoSource: row.photoSource || "", defaultPrice: +row.defaultPrice || 0 }));
    if (!name || !country) { toast("Add a plan name and country first."); return; }
    if (!stops.length) { toast("Add at least one city or stop in the route order."); return; }
    if (!activities.length) { toast("Choose at least one Data Bank tour for this plan."); return; }
    const existing = plans();
    const prior = existing.find((plan) => plan.id === editingPlanId);
    const plan = { id: editingPlanId || idFor(), name, country, stops, activities, savedAt: prior?.savedAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
    const next = prior ? existing.map((item) => item.id === plan.id ? plan : item) : [plan, ...existing];
    localStorage.setItem(PLAN_KEY, JSON.stringify(next));
    renderItineraryPlans();
    resetItineraryPlanEditor();
    toast("Reusable itinerary plan saved and syncing.");
  };

  window.editItineraryPlan = function editItineraryPlan(id) {
    const plan = plans().find((item) => item.id === id);
    if (!plan) return;
    editingPlanId = id;
    document.querySelector("#planName").value = plan.name;
    document.querySelector("#planCountry").value = plan.country;
    document.querySelector("#planStops").value = (plan.stops || []).join(", ");
    document.querySelector("#saveItineraryPlanButton").textContent = "Update plan";
    renderItinerarySources((plan.activities || []).map((row) => row.id));
    document.querySelector("#planName").scrollIntoView({ behavior: "smooth", block: "center" });
  };

  window.removeItineraryPlan = function removeItineraryPlan(id) {
    if (!confirm("Remove this reusable itinerary plan?")) return;
    localStorage.setItem(PLAN_KEY, JSON.stringify(plans().filter((plan) => plan.id !== id)));
    renderItineraryPlans();
    toast("Itinerary plan removed.");
  };

  function tripDayCount() {
    const start = document.querySelector("#start").value;
    const end = document.querySelector("#end").value;
    if (start && end) {
      const count = Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000) + 1;
      if (count > 0) return count;
    }
    return Math.max(1, cities.reduce((total, city) => total + (+city.nights || 0), 0) + 1);
  }

  window.useItineraryPlan = function useItineraryPlan(id) {
    const plan = plans().find((item) => item.id === id);
    if (!plan) return;
    if (document.querySelectorAll("#itinerary .day").length && !confirm("Replace the current day-by-day itinerary with this plan?")) return;
    const currentCountry = document.querySelector("#country").value.trim();
    const routeMatchesPlan = cities.map((city) => norm(city.name)).join("|") === plan.stops.map(norm).join("|");
    if (!cities.length || norm(currentCountry) !== norm(plan.country) || !routeMatchesPlan) {
      if (cities.length && !routeMatchesPlan && !confirm("This plan has a different city route. Replace the quote’s route and day-by-day plan? Existing hotel options for removed cities remain in the Data Bank.")) return;
      document.querySelector("#country").value = plan.country;
      const dayCount = tripDayCount();
      const totalNights = Math.max(1, dayCount - 1);
      const stops = plan.stops.slice(0, Math.min(plan.stops.length, totalNights));
      const weights = stops.map((_, index) => Math.floor(totalNights / stops.length) + (index < totalNights % stops.length ? 1 : 0));
      const priorCities = cities;
      const priorSelected = selected;
      cities = stops.map((name, index) => {
        const priorIndex = priorCities.findIndex((city) => norm(city.name) === norm(name));
        if (priorIndex >= 0) return { ...priorCities[priorIndex], nights: weights[index] || 1 };
        const bankHotel = bankRecords.find((row) => row.type === "hotel" && norm(row.country) === norm(plan.country) && norm(row.city) === norm(name));
        return { name, nights: weights[index] || 1, hotels: [[bankHotel?.name || "Stay to be confirmed", +bankHotel?.defaultPrice || 0, bankHotel?.inclusions || "", bankHotel?.stars || "", bankHotel?.photo || "", -1, -1, bankHotel?.photoCredit || "", bankHotel?.photoSource || ""]] };
      });
      selected = stops.map((name) => {
        const priorIndex = priorCities.findIndex((city) => norm(city.name) === norm(name));
        const chosen = priorSelected[priorIndex] || 0;
        return cities[stops.findIndex((stop) => norm(stop) === norm(name))]?.hotels?.[chosen] ? chosen : 0;
      });
      renderCities();
    }
    const dayCount = tripDayCount();
    const start = document.querySelector("#start").value;
    const totalWeight = Math.max(1, cities.reduce((sum, city) => sum + Math.max(1, +city.nights || 1), 0));
    let prior = 0;
    const boundaries = cities.map((city) => { prior += Math.max(1, +city.nights || 1); return prior; });
    const activityList = plan.activities || [];
    const usageByCity = new Map();
    const rows = Array.from({ length: dayCount }, (_, index) => {
      const night = Math.min(index, Math.max(0, dayCount - 2));
      const target = night / Math.max(1, dayCount - 1) * totalWeight;
      let cityIndex = boundaries.findIndex((boundary) => target < boundary);
      if (index === dayCount - 1 || cityIndex < 0) cityIndex = cities.length - 1;
      const city = cities[cityIndex]?.name || plan.stops[0] || plan.country;
      const inCity = activityList.filter((activity) => norm(activity.city) === norm(city));
      const options = inCity.length ? inCity : activityList;
      const used = usageByCity.get(city) || 0;
      usageByCity.set(city, used + 1);
      const activity = options[used % options.length];
      let date = `Trip day ${index + 1}`;
      if (start) {
        const calendarDate = new Date(start + "T12:00:00");
        calendarDate.setDate(calendarDate.getDate() + index);
        date = calendarDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      }
      return { text: `${city}: ${date} · ${activity?.name || "Open time"}${activity?.description ? " — " + activity.description : ""}`, cost: activity?.defaultPrice || 0, photo: activity?.photo || "", credit: activity?.photoCredit || "", source: activity?.photoSource || "" };
    });
    renderItineraryRows(rows);
    closeNavModal("itineraryLibraryModal");
    refresh();
    toast(`${plan.name} adapted to ${dayCount} trip days and the current route.`);
  };

  renderItineraryPlans();
})();
