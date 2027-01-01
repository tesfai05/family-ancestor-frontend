let people = [];
let searchRequestNumber = 0;
let history = [];
const modal = new bootstrap.Modal(document.getElementById("personModal"));

function focusSearch() {
    const searchInput = document.getElementById("searchInput");

    if (searchInput) {
        searchInput.focus();
        searchInput.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }
}

function personById(id) {
  return people.find(p => p.id === Number(id)) || null;
}
function personName(id) {
  return personById(id)?.name || "Unknown";
}
function childrenOf(id) {
  return people.filter(p => p.fatherId === id || p.motherId === id);
}
function uniqueChildrenOf(id) {
  return [...new Map(childrenOf(id).map(p => [p.id,p])).values()];
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

async function openProfile(id) {
    const main = document.getElementById("mainContent");

    try {
        main.innerHTML = `
            <div class="text-center py-5">
                <div class="spinner-border text-primary"></div>
                <p class="text-secondary mt-2">Loading profile...</p>
            </div>
        `;

        const person = await getPersonById(id);

        history.push(Number(id));
        renderHistory();

        renderApiProfile(person);

    } catch (error) {
        console.error("Could not load profile:", error);

        main.innerHTML = `
            <div class="alert alert-danger">
                Could not load this person's profile.
                ${escapeHtml(error.message)}
            </div>
        `;
    }
}


async function goToHistory(index) {
    const personId = history[index];

    if (!personId) return;

    // Keep only the navigation history up to this person
    history = history.slice(0, index + 1);

    renderHistory();

    const main = document.getElementById("mainContent");

    try {
        main.innerHTML = `
            <div class="text-center py-5">
                <div class="spinner-border text-primary"></div>
                <p class="text-secondary mt-2">Loading profile...</p>
            </div>
        `;

        const person = await getPersonById(personId);

        renderApiProfile(person);

    } catch (error) {
        console.error("Could not load profile:", error);

        main.innerHTML = `
            <div class="alert alert-danger">
                Could not load this person's profile.
                ${escapeHtml(error.message)}
            </div>
        `;
    }
}
function goHome(event) {
  event?.preventDefault();
  history = [];
  render();
}
document.getElementById("homeLink").addEventListener("click", goHome);

function render() {
  renderHistory();
  const main = document.getElementById("mainContent");
  const current = history.length ? personById(history[history.length - 1]) : null;
  if (history.length && !current) history = [];

  if (!current) {
    main.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div><h2 class="mb-1">Find a family member</h2>
          <p class="text-secondary mb-0">Search by a person's name or father's name.</p></div>
        <button class="btn btn-primary" onclick="showAddPerson()">+ Add person</button>
      </div>
      <div class="mb-3">
        <label class="form-label fw-semibold" for="familySearch">Search family members</label>
        <input id="familySearch" class="form-control form-control-lg" type="search"
          placeholder="Enter first name or father's name..." autocomplete="off">
      </div>
      <div class="small text-secondary mb-2" id="searchSummary">Start typing to find a family member.</div>
      <div class="list-group" id="searchResults" aria-live="polite"></div>`;
    const search = document.getElementById("familySearch");
    search.addEventListener("input", () => renderSearchResults(search.value));
    return;
  }

  const father = current.fatherId ? personById(current.fatherId) : null;
  const mother = current.motherId ? personById(current.motherId) : null;
  const spouses = (current.spouseIds || []).map(personById).filter(Boolean);
  const children = uniqueChildrenOf(current.id);

  main.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
      <div>
        <div class="text-secondary small mb-1">FAMILY MEMBER PROFILE</div>
        <h2 class="mb-1">${escapeHtml(current.name)}</h2>
        <div class="text-secondary">${escapeHtml(current.gender || "Gender not specified")} · ID ${current.id}</div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-primary" onclick="showEditPerson(${current.id})">Edit profile</button>
        <button class="btn btn-primary" onclick="showAddPerson(${current.id})">+ Add child</button>
      </div>
    </div>
    <div class="row g-3">
      <div class="col-lg-6">
        <section class="profile-panel">
          <div class="section-label mb-3">Parents</div>
          <div class="mb-3"><div class="small text-secondary">Father</div>
            ${personLink(father)}</div>
          <div><div class="small text-secondary">Mother</div>
            ${personLink(mother)}</div>
        </section>
      </div>
      <div class="col-lg-6">
        <section class="profile-panel">
          <div class="section-label mb-3">Spouses (${spouses.length})</div>
          ${spouses.length ? spouses.map(p => `<div class="mb-2">${personLink(p)}</div>`).join("") : '<span class="text-secondary">No spouses recorded.</span>'}
        </section>
      </div>
      <div class="col-12">
        <section class="profile-panel">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div class="section-label mb-0">Photographs (${(current.photos || []).length})</div>
            <div>
              <input class="d-none" type="file" id="photoUpload" accept="image/*" multiple
                onchange="uploadPhotos(${current.id}, this.files)">
              <button class="btn btn-sm btn-outline-primary" type="button"
                onclick="document.getElementById('photoUpload').click()">+ Upload photographs</button>
            </div>
          </div>
          <div class="form-hint mb-3">You can upload multiple image files. Photos are saved in this browser for this family member.</div>
          <div id="photoGallery" class="row g-3"></div>
          ${(current.photos || []).length ? "" : '<div class="text-secondary" id="noPhotos">No photographs have been added yet.</div>'}
        </section>
      </div>
      <div class="col-12">
        <section class="profile-panel">
          <div class="section-label mb-3">Children (${children.length})</div>
          ${children.length ? `<div class="row g-3" id="childrenGrid"></div>` : '<div class="text-secondary">No children recorded.</div>'}
        </section>
      </div>
    </div>`;
  if (children.length) renderPeople(children, document.getElementById("childrenGrid"));
  renderPhotoGallery(current);
}

function displayPersonName(person) {
  const father = person.fatherId ? personById(person.fatherId) : null;
  return [person.name, father?.name].filter(Boolean).join(" ");
}

async function renderSearchResults(query) {

    const results = document.getElementById("searchResults");
    const summary = document.getElementById("searchSummary");

    if (!results || !summary) return;

    const term = String(query || "").trim();

    results.replaceChildren();

    if (!term) {
        summary.textContent =
            "Start typing to find a family member.";
        return;
    }

    const requestNumber = ++searchRequestNumber;

    summary.textContent = "Searching...";

    try {

        const matches = await searchPersons(term);
        const instruction = document.getElementById("searchInstruction");

        if (instruction) {
          instruction.classList.toggle("d-none", matches.length === 0);
        }

        // Ignore an older response if the user typed again
        if (requestNumber !== searchRequestNumber) return;

        summary.textContent =
            `${matches.length} matching family member` +
            (matches.length === 1 ? "" : "s");

        if (!matches.length) {
            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.textContent = "No matching family members found.";
            results.appendChild(empty);
            return;
        }

        matches.forEach(person => {

            const link = document.createElement("button");

            link.type = "button";
            link.className =
                "list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3";

            const name = document.createElement("span");
            name.className = "fw-semibold";
            name.textContent = person.displayName;

            const detail = document.createElement("span");
            detail.className = "small text-secondary ms-3";
            detail.textContent =
                person.gender || "Gender not specified";

            link.append(name, detail);

            link.addEventListener("click", () => {
                openProfile(person.id);
            });

            results.appendChild(link);
        });

    } catch (error) {

        if (requestNumber !== searchRequestNumber) return;

        console.error("Person search failed:", error);

        summary.textContent = "Search failed.";

        const message = document.createElement("div");
        message.className = "alert alert-danger";
        message.textContent = error.message;

        results.appendChild(message);
    }
}




async function uploadPhotos(personId, fileList) {
  const person = personById(personId);
  if (!person || !fileList?.length) return;
  const files = [...fileList].filter(file => file.type.startsWith("image/"));
  if (!files.length) {
    alert("Please select image files.");
    return;
  }

  const uploadInput = document.getElementById("photoUpload");
  const button = uploadInput?.nextElementSibling;
  if (button) { button.disabled = true; button.textContent = "Uploading..."; }

  try {
    person.photos = person.photos || [];
    for (const file of files) {
      const dataUrl = await compressImage(file);
      person.photos.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        name: file.name,
        dataUrl,
        uploadedAt: new Date().toISOString()
      });
    }
    persist();
    render();
  } catch (error) {
    console.error(error);
    alert("The photographs could not be saved. The images may be too large for this browser's local storage.");
    if (button) { button.disabled = false; button.textContent = "+ Upload photographs"; }
  }
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Invalid image."));
      image.onload = () => {
        const maxDimension = 1400;
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderPhotoGallery(person) {
  const gallery = document.getElementById("photoGallery");
  if (!gallery) return;
  gallery.replaceChildren();
  (person.photos || []).forEach(photo => {
    const col = document.createElement("div");
    col.className = "col-6 col-md-4 col-xl-3";
    const card = document.createElement("div");
    card.className = "photo-card";
    const image = document.createElement("img");
    image.className = "photo-thumb";
    image.src = photo.dataUrl;
    image.alt = photo.name || `Photograph of ${person.name}`;
    image.loading = "lazy";
    const caption = document.createElement("div");
    caption.className = "small text-secondary text-truncate mt-2";
    caption.title = photo.name || "";
    caption.textContent = photo.name || "Photograph";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-sm btn-outline-danger w-100 mt-2";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => removePhoto(person.id, photo.id));
    card.append(image, caption, remove);
    col.appendChild(card);
    gallery.appendChild(col);
  });
}

function removePhoto(personId, photoId) {
  const person = personById(personId);
  if (!person || !confirm("Remove this photograph?")) return;
  person.photos = (person.photos || []).filter(photo => photo.id !== photoId);
  persist();
  render();
}

function personLink(person) {
  return person
    ? `<a class="person-link" href="#" onclick="openProfile(${person.id});return false;">${escapeHtml(person.name)}</a>`
    : '<span class="text-secondary">Not recorded</span>';
}
function renderHistory() {
  const nav = document.getElementById("historyNav");
  nav.replaceChildren();
  history.forEach((id, index) => {
    const p = personById(id);
    if (!p) return;
    const a = document.createElement("a");
    a.href = "#";
    a.className = "sidebar-item" + (index === history.length - 1 ? " active" : "");
    a.textContent = p.name;
    a.addEventListener("click", e => { e.preventDefault(); goToHistory(index); });
    nav.appendChild(a);
  });
}
function renderPeople(list, container) {
  container.replaceChildren();
  if (!list.length) {
    container.innerHTML = '<div class="col-12"><div class="empty-state">No family members recorded yet.</div></div>';
    return;
  }
  list.forEach(p => {
    const col = document.createElement("div");
    col.className = "col-md-6 col-xl-4";
    const card = document.createElement("div");
    card.className = "person-card";
    const title = document.createElement("div");
    title.className = "d-flex justify-content-between gap-2 align-items-start";
    const name = document.createElement("a");
    name.href = "#"; name.className = "person-link fs-5";
    name.textContent = p.name;
    name.addEventListener("click", e => { e.preventDefault(); openProfile(p.id); });
    const gender = document.createElement("span");
    gender.className = "badge text-bg-light";
    gender.textContent = p.gender || "Not specified";
    title.append(name, gender);
    const info = document.createElement("div");
    info.className = "small text-secondary mt-2";
    const childCount = uniqueChildrenOf(p.id).length;
    info.textContent = `${childCount} child${childCount === 1 ? "" : "ren"} · ${(p.spouseIds || []).length} spouse(s)`;
    const actions = document.createElement("div");
    actions.className = "d-flex gap-2 mt-3";
    const edit = document.createElement("button");
    edit.className = "btn btn-sm btn-outline-primary";
    edit.textContent = "Edit";
    edit.onclick = () => showEditPerson(p.id);
    const del = document.createElement("button");
    del.className = "btn btn-sm btn-outline-danger";
    del.textContent = "Delete";
    del.onclick = () => deletePerson(p.id);
    actions.append(edit, del);
    card.append(title, info, actions);
    col.appendChild(card); container.appendChild(col);
  });
}

function fillPersonSelect(select, selectedId, excludedId, genderFilter) {
    select.innerHTML = '<option value="">Not recorded</option>';

    people
        .filter(p =>
            Number(p.id) !== Number(excludedId) &&
            (!genderFilter || !p.gender || p.gender === genderFilter)
        )
        .sort((a, b) =>
            getPersonDisplayName(a).localeCompare(getPersonDisplayName(b))
        )
        .forEach(p => {
            const option = document.createElement("option");

            option.value = p.id;
            option.textContent = getPersonDisplayName(p);
            option.selected = Number(selectedId) === Number(p.id);

            select.appendChild(option);
        });
}

function getPersonDisplayName(person) {
    if (person.displayName) {
        return person.displayName;
    }

    const father = people.find(
        p => Number(p.id) === Number(person.fatherId)
    );

    const firstName = person.firstName || person.name || "";

    return father
        ? `${firstName} ${father.firstName || father.name}`
        : firstName;
}

function fillSpouseSelect(selectedIds, excludedId) {
    const select = document.getElementById("spouseIds");

    select.replaceChildren();

    people
        .filter(p => Number(p.id) !== Number(excludedId))
        .sort((a, b) =>
            getPersonDisplayName(a).localeCompare(getPersonDisplayName(b))
        )
        .forEach(p => {
            const option = document.createElement("option");

            option.value = p.id;
            option.textContent = getPersonDisplayName(p);

            option.selected = (selectedIds || [])
                .map(Number)
                .includes(Number(p.id));

            select.appendChild(option);
        });
}

function updateParentOptions() {
    const father = document.getElementById("fatherId");
    const mother = document.getElementById("motherId");

    const editId =
        Number(document.getElementById("personId").value) || null;

    const selectedFather = father.value;
    const selectedMother = mother.value;

    // Father must be male, regardless of the child's gender.
    fillPersonSelect(
        father,
        selectedFather,
        editId,
        "Male"
    );

    // Mother must be female, regardless of the child's gender.
    fillPersonSelect(
        mother,
        selectedMother,
        editId,
        "Female"
    );
}

document.getElementById("personGender").addEventListener("change", updateParentOptions);

function showAddPerson(parentId = null) {
    resetProfilePhotoPreview();
    const form = document.getElementById("personForm");

    form.reset();

    document.getElementById("personId").value = "";
    document.getElementById("modalTitle").textContent =
        parentId ? "Add Child" : "Add Family Member";

    document.getElementById("formError").classList.add("d-none");

    const fatherSelect = document.getElementById("fatherId");
    const motherSelect = document.getElementById("motherId");

    fillPersonSelect(fatherSelect, null, null, null);
    fillPersonSelect(motherSelect, null, null, null);
    fillSpouseSelect([], null);

    if (parentId) {
        const parent = personById(parentId);

        if (parent?.gender === "Male") {
            fatherSelect.value = parentId;
        } else if (parent?.gender === "Female") {
            motherSelect.value = parentId;
        }
    }

    modal.show();
}
function showEditPerson(id) {
  const p = personById(id);
  setProfilePhotoPreview(p)
  if (!p) return;
  document.getElementById("personForm").reset();
  document.getElementById("personId").value = p.id;
  document.getElementById("personName").value = p.name;
  document.getElementById("personGender").value = p.gender || "";
  document.getElementById("modalTitle").textContent = "Edit family member";
  document.getElementById("formError").classList.add("d-none");
  
  fillPersonSelect(
    document.getElementById("fatherId"),
    p.fatherId,
    p.id,
    "Male"
  );

  fillPersonSelect(
    document.getElementById("motherId"),
    p.motherId,
    p.id,
    "Female"
  );
  fillSpouseSelect(p.spouseIds || [], p.id);
  modal.show();
}

function showFormError(message) {
  const el = document.getElementById("formError");
  el.textContent = message;
  el.classList.remove("d-none");
}

document.getElementById("personForm").addEventListener("submit", async event => {
    event.preventDefault();

    const id = Number(document.getElementById("personId").value) || null;

    const name = document.getElementById("personName").value.trim();
    const gender = document.getElementById("personGender").value || null;

    const fatherId = Number(document.getElementById("fatherId").value) || null;
    const motherId = Number(document.getElementById("motherId").value) || null;

    const spouseIds = [
        ...document.getElementById("spouseIds").selectedOptions
    ].map(option => Number(option.value));

    const existing = id ? personById(id) : null;

    // Frontend validation
    if (!name) {
        return showFormError("Please enter a name.");
    }

    if (fatherId && fatherId === motherId) {
        return showFormError("The same person cannot be both father and mother.");
    }

    if (id && [fatherId, motherId, ...spouseIds].includes(id)) {
        return showFormError("A person cannot be their own parent or spouse.");
    }

    if (fatherId && !personById(fatherId)) {
        return showFormError("The selected father does not exist.");
    }

    if (motherId && !personById(motherId)) {
        return showFormError("The selected mother does not exist.");
    }

    const saveButton = event.submitter;
    const originalText = saveButton?.textContent;

    if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
    }

    try {
        // Match the Spring Boot PersonRequest fields
        const personData = {
            firstName: name,
            gender: gender,
            fatherId: fatherId,
            motherId: motherId,
            biography: existing?.biography || ""
        };

        let savedPerson;

        if (id) {
            // UPDATE
            savedPerson = await updatePerson(id, personData);
        } else {
            // CREATE
            savedPerson = await createPerson(personData);
        }

        const personId = savedPerson.id;

        // Synchronize spouse relationships
        const oldSpouseIds = existing?.spouseIds || [];

        const spousesToAdd = spouseIds.filter(
            spouseId => !oldSpouseIds.includes(spouseId)
        );

        const spousesToRemove = oldSpouseIds.filter(
            spouseId => !spouseIds.includes(spouseId)
        );

        for (const spouseId of spousesToRemove) {
            await removeSpouse(personId, spouseId);
        }

        for (const spouseId of spousesToAdd) {
            await addSpouse(personId, spouseId);
        }

        // Reload data from MySQL
        await refreshPeople();

        modal.hide();
        // After saving the person successfully
        await uploadProfilePhoto(personId);

        // Open the saved person's profile
        await openProfile(personId);

    } catch (error) {
        console.error("Could not save person:", error);
        showFormError(error.message || "Could not save this person.");
    } finally {
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.textContent = originalText || "Save person";
        }
    }
});

document.getElementById("profilePhotoInput")
    ?.addEventListener("change", previewProfilePhoto);

async function deletePerson(id) {
    const person = personById(id);

    if (!person) {
        return;
    }

    const confirmed = confirm(
        `Delete ${person.name}? This action cannot be undone.`
    );

    if (!confirmed) {
        return;
    }

    try {
        await removePerson(id);

        // Remove from navigation history
        history = history.filter(personId => personId !== id);

        // Reload the latest data
        await refreshPeople();

        // Return to home/search
        history = [];
        render();

        alert(`${person.name} was deleted successfully.`);

    } catch (error) {
        console.error("Could not delete person:", error);

        alert(
            `Could not delete ${person.name}.\n${error.message}`
        );
    }
}

// API configuration
const API_BASE_URL = "http://localhost:9090/api/persons";
const API_ORIGIN = "http://localhost:9090";

// Common API request handler
async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...options.headers
        }
    });

    if (!response.ok) {
        let message = `Request failed: ${response.status}`;

        try {
            const error = await response.json();
            message = error.message || error.detail || message;
        } catch {
            // Keep default message if response is not JSON
        }

        throw new Error(message);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

// Convert backend PersonResponse into frontend structure
function mapPerson(person) {
    return {
        id: person.id,
        name: person.firstName,
        gender: person.gender,
        fatherId: person.fatherId,
        motherId: person.motherId,
        spouseIds: person.spouseIds || [],
        biography: person.biography || "",
        photoUrl: person.profilePhoto || null,
        displayName: person.displayName
    };
}

// GET all people
async function getAllPersons() {
    const result = await apiRequest("");
    return result.map(mapPerson);
}

// GET one person
async function getPersonById(id) {
    return apiRequest(`/${id}`);
}

// Search people
async function searchPersons(query) {
    const params = new URLSearchParams({ query });
    return apiRequest(`/search?${params}`);
}

// CREATE person
async function createPerson(personData) {
    return apiRequest("", {
        method: "POST",
        body: JSON.stringify(personData)
    });
}

// UPDATE person
async function updatePerson(id, personData) {
    return apiRequest(`/${id}`, {
        method: "PUT",
        body: JSON.stringify(personData)
    });
}

// DELETE person
async function removePerson(id) {
    return apiRequest(`/${id}`, {
        method: "DELETE"
    });
}

// ADD spouse relationship
async function addSpouse(personId, spouseId) {
    return apiRequest(`/${personId}/spouses/${spouseId}`, {
        method: "POST"
    });
}

// REMOVE spouse relationship
async function removeSpouse(personId, spouseId) {
    return apiRequest(`/${personId}/spouses/${spouseId}`, {
        method: "DELETE"
    });
}

// Profile photo URL
function getProfilePhotoUrl(person) {
    return person.profilePhoto
        ? `${API_ORIGIN}${person.profilePhoto}`
        : null;
}

// Load all people into frontend memory
async function refreshPeople() {
    people = await getAllPersons();
}

function renderRelatedPeople(people, emptyMessage) {
    if (!people || people.length === 0) {
        return `<p class="text-secondary mb-0">${emptyMessage}</p>`;
    }

    return `
        <div class="d-flex flex-column gap-2">
            ${people.map(relative => {
                const photoUrl = getProfilePhotoUrl(relative);

                return `
                    <button
                        type="button"
                        class="btn btn-light border d-flex align-items-center gap-3 text-start"
                        onclick="openProfile(${Number(relative.id)})"
                    >
                        ${
                            photoUrl
                                ? `<img
                                    src="${escapeHtml(photoUrl)}"
                                    alt="${escapeHtml(relative.firstName)}"
                                    class="rounded-circle"
                                    style="width:44px;height:44px;object-fit:cover;"
                                >`
                                : `<div class="rounded-circle bg-secondary-subtle
                                           d-flex align-items-center justify-content-center"
                                       style="width:44px;height:44px;">
                                       <i class="bi bi-person"></i>
                                   </div>`
                        }

                        <span class="fw-semibold">
                            ${escapeHtml(relative.displayName || relative.firstName)}
                        </span>

                        <i class="bi bi-chevron-right ms-auto text-secondary"></i>
                    </button>
                `;
            }).join("")}
        </div>
    `;
}

function renderApiProfile(person) {
    const main = document.getElementById("mainContent");
    const photoUrl = getProfilePhotoUrl(person);

    const father = person.fatherId ? personById(person.fatherId) : null;
    const mother = person.motherId ? personById(person.motherId) : null;

    const fatherDisplayName = father
        ? getPersonDisplayName(father)
        : person.fatherName || "Not recorded";

    const motherDisplayName = mother
        ? getPersonDisplayName(mother)
        : person.motherName || "Not recorded";

    main.innerHTML = `
        <!-- Profile Header -->
        <div class="d-flex flex-wrap justify-content-between
                    align-items-center gap-3 mb-4">

            <div class="d-flex align-items-center gap-3">

                ${
                    photoUrl
                        ? `<img
                            src="${escapeHtml(photoUrl)}"
                            alt="${escapeHtml(person.firstName)}"
                            class="profile-avatar"
                        >`
                        : `<div class="profile-avatar-placeholder">
                            <i class="bi bi-person"></i>
                           </div>`
                }

                <div>
                    <div class="text-secondary small">
                        FAMILY MEMBER PROFILE
                    </div>

                    <h2 class="mb-1">
                        ${escapeHtml(person.displayName || person.firstName)}
                    </h2>

                    <div class="text-secondary">
                      ${escapeHtml(person.gender || "Gender not specified")}
                    </div>
                </div>
            </div>

            <div class="d-flex gap-2">
              <button
                class="btn btn-success"
                onclick="showAddPerson(${person.id})">
                <i class="bi bi-plus-lg"></i> Add Child
              </button>

              <button
                class="btn btn-outline-primary"
                onclick="showEditPerson(${person.id})">
                Edit profile
              </button>
              <button class="btn btn-outline-success"
                onclick="openFamilyTree(${person.id})">
                <i class="bi bi-diagram-3"></i> Family Tree
              </button>
            </div>
        </div>

        <!-- Family Relationships -->
        <div class="row g-3">

            <!-- Parents -->
            <div class="col-md-6">
                <section class="profile-panel">
                    <div class="section-label mb-3">Parents</div>

                    <div class="mb-3">
                        <div class="small text-secondary">Father</div>
                        ${escapeHtml(fatherDisplayName || "Not recorded")}
                    </div>

                    <div>
                        <div class="small text-secondary">Mother</div>
                        ${escapeHtml(motherDisplayName || "Not recorded")}
                    </div>
                </section>
            </div>

            <!-- Spouses -->
            <div class="col-md-6">
                <section class="profile-panel">
                    <div class="section-label mb-3">
                        Spouses (${(person.spouses || []).length})
                    </div>

                    ${renderRelatedPeople(
                        person.spouses,
                        "No spouses recorded."
                    )}
                </section>
            </div>

            <!-- Children -->
            <div class="col-md-6">
                <section class="profile-panel">
                    <div class="section-label mb-3">
                        Children (${(person.children || []).length})
                    </div>

                    ${renderRelatedPeople(
                        person.children,
                        "No children recorded."
                    )}
                </section>
            </div>

            <!-- Siblings -->
            <div class="col-md-6">
                <section class="profile-panel">
                    <div class="section-label mb-3">
                        Siblings (${(person.siblings || []).length})
                    </div>

                    ${renderRelatedPeople(
                        person.siblings,
                        "No siblings recorded."
                    )}
                </section>
            </div>

            <!-- Biography -->
            <div class="col-12">
                <section class="profile-panel">
                    <div class="section-label mb-3">Biography</div>

                    <p class="mb-0">
                        ${escapeHtml(person.biography || "No biography recorded.")}
                    </p>
                </section>
            </div>

        </div>
    `;
}

// =======TREE========

async function openFamilyTree(personId) {
    const main = document.getElementById("mainContent");

    // Display loading state
    main.innerHTML = `
        <div class="container-fluid family-tree-page">
            <div class="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h3>Family Tree</h3>
                    <p class="text-secondary">
                        Explore your family across generations.
                    </p>
                </div>

                <button class="btn btn-outline-secondary"
                        onclick="openProfile(${personId})">
                    <i class="bi bi-person"></i> Back to Profile
                </button>
            </div>

            <div id="familyTreeContainer">
                <div class="text-center p-4">
                    <div class="spinner-border text-primary"></div>
                    <p class="mt-2">Loading family tree...</p>
                </div>
            </div>
        </div>
    `;

    try {
        const response = await fetch(
            `${API_BASE_URL}/${personId}/complete-family-tree?ancestorDepth=4&descendantDepth=3`
        );

        if (!response.ok) {
            throw new Error("Failed to load family tree.");
        }

        const familyTree = await response.json();

        console.log("Combined Family Tree:", familyTree);

        // Render the tree after receiving API data
        renderCombinedFamilyTree(familyTree);

    } catch (error) {
        console.error("Family tree loading error:", error);

        main.innerHTML = `
            <div class="container-fluid family-tree-page">
                <button class="btn btn-outline-secondary mb-3"
                        onclick="openProfile(${personId})">
                    <i class="bi bi-arrow-left"></i> Back to Profile
                </button>

                <div class="alert alert-danger">
                    Unable to load the family tree.
                    ${escapeTreeText(error.message)}
                </div>
            </div>
        `;
    }
}



function renderCombinedFamilyTree(tree) {
    const container = document.getElementById("familyTreeContainer");

    if (!container || !tree) return;

    const root = tree.person;
    const ancestors = tree.ancestors;
    const descendants = tree.descendants;
    const siblings = tree.siblings || [];

    const hasAncestors =
        ancestors &&
        ancestors.person &&
        (ancestors.father || ancestors.mother);

    const hasDescendants =
        descendants &&
        ((descendants.children || []).length > 0 ||
         (descendants.spouses || []).length > 0);

    container.innerHTML = `
        <div class="family-tree">

            ${hasAncestors ? `
                <section class="tree-section">
                    <h5>
                        <i class="bi bi-arrow-up-circle"></i>
                        Ancestors
                    </h5>

                    ${renderAncestorNode(ancestors)}
                </section>
            ` : ""}

            <section class="tree-section root-section">
                <h5>
                    <i class="bi bi-person-circle"></i>
                    Selected Person
                </h5>

                ${renderPersonCard(root)}

                ${siblings.length ? `
                    <details class="tree-branch">
                        <summary>
                            Siblings (${siblings.length})
                        </summary>

                        <div class="tree-children">
                            ${siblings.map(renderPersonCard).join("")}
                        </div>
                    </details>
                ` : ""}
            </section>

            ${hasDescendants ? `
                <section class="tree-section">
                    <h5>
                        <i class="bi bi-arrow-down-circle"></i>
                        Descendants
                    </h5>

                    ${renderDescendantNode(descendants)}
                </section>
            ` : ""}

        </div>
    `;
}



// Display a person card with profile navigation
function renderPersonCard(person) {
    if (!person) return "";

    const name = escapeTreeText(
        person.displayName || person.firstName || "Unknown"
    );

    const photo = person.photoUrl
        ? `${API_BASE_URL.replace("/api/persons", "")}${person.photoUrl}`
        : null;

    return `
        <div class="tree-person-card">

            <button type="button"
                    class="tree-person-link"
                    onclick="openProfile(${Number(person.id)})">

                ${
                    photo
                    ? `<img src="${escapeTreeText(photo)}"
                            alt="${name}"
                            class="tree-person-photo"
                            onerror="this.style.display='none'">`
                    : `<div class="tree-person-placeholder">
                            <i class="bi bi-person"></i>
                       </div>`
                }

                <span>${name}</span>
            </button>

        </div>
    `;
}


// Display ancestors recursively


function renderAncestorNode(node, isRoot = true) {
    if (!node || !node.person) return "";

    const parents = [];

    if (node.father) {
        parents.push(renderAncestorNode(node.father, false));
    }

    if (node.mother) {
        parents.push(renderAncestorNode(node.mother, false));
    }

    // Selected person: show only their parents, not themselves.
    if (isRoot) {
        return parents.length ? `
            <div class="ancestor-node">
                <div class="tree-children">
                    ${parents.join("")}
                </div>
            </div>
        ` : "";
    }

    // Ancestors: show their person card and their own parents.
    return `
        <div class="ancestor-node">

            ${renderPersonCard(node.person)}

            ${parents.length ? `
                <details class="tree-branch" open>
                    <summary>
                        Parents (${parents.length})
                    </summary>

                    <div class="tree-children">
                        ${parents.join("")}
                    </div>
                </details>
            ` : ""}

        </div>
    `;
}


// Display descendants and spouses recursively
function renderDescendantNode(person) {
    if (!person) return "";

    const spouses = person.spouses || [];
    const children = person.children || [];

    return `
        <div class="descendant-node">

            ${renderPersonCard(person)}

            ${spouses.length ? `
                <details class="tree-branch">
                    <summary>
                        Spouses (${spouses.length})
                    </summary>

                    <div class="tree-children">
                        ${spouses.map(renderPersonCard).join("")}
                    </div>
                </details>
            ` : ""}

            ${children.length ? `
                <details class="tree-branch">
                    <summary>
                        Children (${children.length})
                    </summary>

                    <div class="tree-children">
                        ${children.map(renderDescendantNode).join("")}
                    </div>
                </details>
            ` : ""}

        </div>
    `;
}


// Safely display API-provided text
function escapeTreeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// PROFILE PICTURE

function previewProfilePhoto(event) {
    const file = event.target.files[0];
    const preview = document.getElementById("profilePhotoPreview");

    if (!file) return;

    if (!["image/jpeg", "image/png"].includes(file.type)) {
        alert("Please select a JPG or PNG image.");
        event.target.value = "";
        preview.style.display = "none";
        return;
    }

    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";
}


async function uploadProfilePhoto(personId) {
    const input = document.getElementById("profilePhotoInput");

    if (!input || !input.files.length) {
        return;
    }

    const file = input.files[0];

    const formData = new FormData();

    // Assumes your backend uses @RequestParam("file")
    formData.append("file", file);

    const response = await fetch(
        `${API_BASE_URL}/${personId}/photo`,
        {
            method: "POST",
            body: formData
        }
    );

    if (!response.ok) {
        const errorMessage = await response.text();

        throw new Error(
            errorMessage || "Failed to upload profile picture."
        );
    }

    console.log("Profile picture uploaded successfully.");
}

function resetProfilePhotoPreview() {
    const input = document.getElementById("profilePhotoInput");
    const preview = document.getElementById("profilePhotoPreview");

    if (input) {
        input.value = "";
    }

    if (preview) {
        preview.src = "";
        preview.style.display = "none";
    }
}

function setProfilePhotoPreview(person) {
    const input = document.getElementById("profilePhotoInput");
    const preview = document.getElementById("profilePhotoPreview");

    if (input) input.value = "";

    if (person.photoUrl) {
        preview.src = `${API_BASE_URL.replace("/api/persons", "")}${person.photoUrl}?t=${Date.now()}`;
        preview.style.display = "block";
    } else {
        preview.src = "";
        preview.style.display = "none";
    }
}


// === initializeApp =====

async function initializeApp() {
    const main = document.getElementById("mainContent");

    main.innerHTML = `
        <div class="text-center py-5">
            <div class="spinner-border text-primary"></div>
            <p class="text-secondary mt-2">Loading family members...</p>
        </div>
    `;

    try {
        await refreshPeople();
        render();
    } catch (error) {
        console.error("Could not load family members:", error);

        main.innerHTML = `
            <div class="alert alert-danger">
                Could not connect to the family members API.
                ${escapeHtml(error.message)}
            </div>
        `;
    }
}

initializeApp();

