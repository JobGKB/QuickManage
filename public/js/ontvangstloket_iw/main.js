console.log("Script loaded ontvangstloket");

const inputSelectionLeverancier = document.getElementById("inputSelectionLeverancier");
const inputSelectionFile = document.getElementById("excelFile_req");


// Holds the latest response payload so other handlers (e.g. Verzenden) can use it
let currentResponseData = null;

const ALLOWED_SOURCE_EXTENSIONS = ['csv', 'xlsx'];
const DEFAULT_FILE_LABEL = 'Selecteer hier uw bestand';

function isAllowedSourceFile(file) {
    if (!file) return false;
    const ext = file.name.split('.').pop().toLowerCase();
    return file.name.includes('.') && ALLOWED_SOURCE_EXTENSIONS.includes(ext);
}

// The "accept" filter can be bypassed via "All files", so reject other types here.
function handleSourceFileChange(input) {
    const file = input.files[0];
    const label = document.getElementById('excelFile_label');
    const fileLabel = document.getElementById('fileLabel');
    const nameInput = document.getElementById('sourceFileName');

    if (file && !isAllowedSourceFile(file)) {
        input.value = '';
        label.textContent = 'Alleen .csv of .xlsx bestanden zijn toegestaan';
        label.classList.add('outline_red2');
        fileLabel.classList.add('c_red');
        nameInput.value = '';
        return;
    }

    label.textContent = file ? file.name : DEFAULT_FILE_LABEL;
    label.classList.remove('outline_red2');
    fileLabel.classList.remove('c_red');
    nameInput.value = file ? file.name : '';
}


function handleFormSubmit(event) {
    event.preventDefault();

    const selectedLeverancier = inputSelectionLeverancier.value;
    const selectedFile = inputSelectionFile.files[0];
    const inputFile = inputSelectionFile.files;
    const selectedFileName = inputSelectionFile.files[0] ? inputSelectionFile.files[0].name : "No file selected";
    const inputFileName = document.getElementById("sourceFileName");
    let isValid = true
   
    if(selectedLeverancier) {
    document.getElementById('LabelLeverancier').classList.remove('c_red');
    }else{
    document.getElementById('LabelLeverancier').classList.add('c_red');
    isValid = false;
    }
    
    if(inputFile.length > 0 && isAllowedSourceFile(selectedFile)){
    document.getElementById('excelFile_label').classList.remove('outline_red2');
    document.getElementById('fileLabel').classList.remove('c_red');

    }else{
    document.getElementById('excelFile_label').classList.add('outline_red2');
    document.getElementById('fileLabel').classList.add('c_red');

    isValid = false;
    } 

    if(inputFileName.value.length > 0){
        console.log(inputFileName);
    document.getElementById('sourceFileName').classList.remove('outline_red2');
    document.getElementById('fileNameLabel').classList.remove('c_red');

    }else{
    document.getElementById('sourceFileName').classList.add('outline_red2');
    document.getElementById('fileNameLabel').classList.add('c_red');

    isValid = false;
    } 
 
    if(isValid){
    
    const sendData = {
        supplier: selectedLeverancier,
        sourceFile: selectedFileName,
        inputFileName: inputFileName.value
    };

    console.log("Verzonden Input:", sendData);
     
    document.getElementById("mess1").style.display = 'block';
    document.getElementById("loading").style.display = 'flex';

    // 1) Upload the source file to the FME TEMP folder, then 2) run the workspace
    uploadAndConvert(selectedFile, sendData);

    }


   
    // Hier kun je verdere acties ondernemen, zoals het verzenden van gegevens naar de server
}


// FME calls go through the server-side proxy in Ontvangstloket_IWController,
// so the FME token never reaches the browser.
const ONTVANGSTLOKET_API = "/Ontvangstloket-IW/api";

function csrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.content : "";
}

async function uploadAndConvert(file, sendData) {
    try {
        // STEP 1: upload the source file to the FME TEMP folder (FME Flow REST API V4)
        await uploadFileToFME(file);

        // STEP 2: on success, run the workspace via fmedatastreaming
        // const responseData = await streamWorkspace(sendData);
        const responseData =  await streamWorkspace(sendData);


        document.getElementById("mess1").style.display = 'none';
        document.getElementById("loading").style.display = 'none';

        getResponse(responseData);
    } catch (err) {
        console.error("Conversie mislukt:", err);
        document.getElementById("loading").style.display = 'none';
        document.getElementById("mess1").style.display = 'none';
        const errEl = document.getElementById("errorMessage");
        if (errEl) {
            errEl.style.display = "block";
            errEl.innerHTML = 'Error... conversie kan niet gestart worden.<br/><div class="bold"> Neem contact op met Dirk-Jan of Job</div>';
        }
    }
}

// STEP 1: upload the file to the FME TEMP folder (via the server-side proxy)
async function uploadFileToFME(file) {
    const formData = new FormData();
    formData.append("file", file, file.name);

    const response = await fetch(`${ONTVANGSTLOKET_API}/upload`, {
        method: "POST",
        headers: {
            "Accept": "application/json",
            "X-CSRF-TOKEN": csrfToken()
        },
        body: formData
    });

    if (!response.ok) {
        throw new Error(`Upload naar FME TEMP mislukt. Status: ${response.status}`);
    }

    const result = await response.json();
    console.log("Bestand geupload naar FME TEMP:", result);
    return result;
}

// STEP 2: run the workspace via fmedatastreaming with INIT_JSON (the server adds SOURCE_FILE + token)
async function streamWorkspace(sendData) {
    // FME workspace expects INIT_JSON (JSON string) and SOURCE_FILE (temp path)
    const initJson = JSON.stringify({
        supplier: sendData.supplier,
        sourceFileName: sendData.inputFileName
    });

    const response = await fetch(`${ONTVANGSTLOKET_API}/run`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-CSRF-TOKEN": csrfToken()
        },
        body: JSON.stringify({ init_json: JSON.stringify(initJson) })
    });
    if (!response.ok) {
        throw new Error(`Datastreaming van workspace mislukt. Status: ${response.status}`);
    }

    const data = await response.json();
    console.log("Workspace response:", data);
    return data;
}

// Minimal HTML escaping for values placed into innerHTML.
function escapeHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Extract an option list (e.g. "werkorder") from the response by name.
function getListValues(defs, name) {
    const lists = (defs && defs.lists) || [];
    const list = lists.find(l => l.name === name) || { values: [] };
    return list.values || [];
}

// Build a searchable combobox: a text input plus a filtered dropdown.
// .field-display is the visible input, .field-value holds the selected value.
function buildWerkorderSearchHTML(placeholder) {
    return (
        '<div class="werkorder-search">' +
            '<input type="text" class="input-form werkorder-input field-display" placeholder="' + escapeHtml(placeholder || 'zoek werkorder') + '" autocomplete="off">' +
            '<input type="hidden" class="werkorder-value field-value">' +
            '<ul class="werkorder-list"></ul>' +
        '</div>'
    );
}

// Fill a table cell with the input matching the field "type".
// Select fields use the response list with the same name (e.g. "werkorder").
function buildFieldCell(td, field, defs) {
    const type = String(field.type || 'text').toLowerCase();
    const defaultValue = field.default == null ? '' : String(field.default);

    if (type === 'select') {
        const values = getListValues(defs, field.name);
        td.innerHTML = buildWerkorderSearchHTML(field.placeholder);
        setupWerkorderSearch(td, values);

        if (defaultValue !== '' && values.some(v => String(v.value) === defaultValue)) {
            td.querySelector('.field-display').value = defaultValue;
            td.querySelector('.field-value').value = defaultValue;
        }
        return;
    }

    const input = document.createElement('input');
    input.type = type === 'number' ? 'number' : 'text';
    input.className = 'input-form field-display field-value';
    input.value = defaultValue;
    if (field.placeholder) input.placeholder = field.placeholder;
    if (type === 'number') input.step = 'any';
    input.addEventListener('input', () => {
        if (isFieldValueValid(field, input.value)) {
            input.classList.remove('outline_red2');
        }
    });
    td.appendChild(input);
}

// Required fields must be filled in; required numbers must be > 0.
function isFieldValueValid(field, raw) {
    const value = String(raw == null ? '' : raw).trim();
    if (!field.required) return true;
    if (value === '') return false;
    if (String(field.type).toLowerCase() === 'number') {
        const num = parseFloat(value);
        return !isNaN(num) && num > 0;
    }
    return true;
}

// Wire prefix-filtering and selection for one Projectcode combobox.
function setupWerkorderSearch(container, values) {
    const input = container.querySelector('.werkorder-input');
    const hidden = container.querySelector('.werkorder-value');
    const list = container.querySelector('.werkorder-list');
    const MAX_RESULTS = 50;

    function render(matches) {
        list.innerHTML = '';
        matches.forEach(v => {
            const li = document.createElement('li');
            li.className = 'werkorder-item';
            li.dataset.value = v.value;
            li.innerHTML =
                '<span class="werkorder-item-value">' + escapeHtml(v.value) + '</span>';
            list.appendChild(li);
        });
        list.style.display = matches.length ? 'block' : 'none';
    }

    function filter() {
        const q = input.value.trim().toLowerCase();
        const matches = (q === ''
            ? values
            : values.filter(v => String(v.value).toLowerCase().startsWith(q))
        ).slice(0, MAX_RESULTS);
        render(matches);
    }

    input.addEventListener('focus', filter);
    input.addEventListener('input', () => {
        hidden.value = ''; // typing invalidates any previous selection
        input.classList.remove('outline_red2');
        filter();
    });

    // mousedown fires before the input's blur, so the selection is not lost.
    list.addEventListener('mousedown', (e) => {
        const li = e.target.closest('.werkorder-item');
        if (!li) return;
        e.preventDefault();
        input.value = li.dataset.value;
        hidden.value = li.dataset.value;
        input.classList.remove('outline_red2');
        list.style.display = 'none';
    });

    input.addEventListener('blur', () => {
        setTimeout(() => { list.style.display = 'none'; }, 150);
    });
}

// Data-stream the filled-in INIT_JSON payload to the second FME workspace.
// The server uses the submitTarget FME returned in step 2 (stored in the session).
async function submitToWorkspace(target, payload) {
    const t = target || {};
    if (!t.repository || !t.workspace) {
        throw new Error('submitTarget ontbreekt in de response.');
    }

    const response = await fetch(`${ONTVANGSTLOKET_API}/submit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-CSRF-TOKEN': csrfToken()
        },
        body: JSON.stringify({ init_json: JSON.stringify(payload) })
    });
    if (!response.ok) {
        let detail = '';
        try { detail = (await response.json()).message || ''; } catch (e) { /* non-JSON error body */ }
        throw new Error(`Verzenden naar workspace mislukt. Status: ${response.status}${detail ? ' - ' + detail : ''}`);
    }

    const text = await response.text();
    try {
        return JSON.parse(text);
    } catch (e) {
        return text;
    }
}

// Extract download URL + success status from the second workspace response.
function extractDownloadInfo(result) {
    let data = result;
    if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { data = null; }
    }
    if (!data || typeof data !== 'object') {
        // Fall back to a bare URL string
        const raw = String(result || '').trim();
        return { success: /^https?:\/\//i.test(raw), url: /^https?:\/\//i.test(raw) ? raw : '' };
    }

    const sr = data.serviceResponse || data;
    const status = (sr.statusInfo && sr.statusInfo.status) || '';
    const success = String(status).toLowerCase() === 'success';

    const engine = (sr.fmeTransformationResult && sr.fmeTransformationResult.fmeEngineResponse) || {};
    const url = sr.url || engine.downloadUrl || data.downloadUrl || data.url || '';

    return { success, url };
}

// Trigger a browser download for a blob or URL.
function triggerDownload(href, filename, revoke) {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename || '';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revoke) setTimeout(() => URL.revokeObjectURL(href), 1000);
}

// On success: auto-download the result zip; keep a manual link as fallback.
function handleSubmitResult(result) {
    const link = document.getElementById('downloadCsv');
    const { success, url } = extractDownloadInfo(result);

    if (success && url) {
        triggerDownload(url, '');
    }

    if (link) {
        if (url) {
            link.href = url;
            link.style.display = '';
        } else {
            link.style.display = 'none';
        }
    }
}

    function getResponse(responseData){
        const descr = document.getElementById('screen1Descr').style.display = 'none';
        const wrapper = document.getElementById('screen1').style.display = 'none';
        const submitBTN = document.getElementById('myForm').style.display = 'none';
        const screen2 = document.getElementById('screen2').style.display = 'block';
        

            const responsDataSupplier = responseData.supplier;
            const responseDataFile = responseData.sourceFileName;
            const responseDataGroups = responseData.groups || [];
            const responseDataFields = responseData.fields || [];

            const descr2 = document.getElementById('screen2Descr').innerHTML = responseData.supplier + " - " + responseData.sourceFileName;

            // Keep response data available for the Verzenden submission
            currentResponseData = responseData;

            // Columns: Id + Info from groups, then one column per unique field name (label = header)
            const columns = [];
            responseDataFields.forEach(field => {
                if (field && field.name && !columns.some(c => c.name === field.name)) {
                    columns.push(field);
                }
            });

            const tableHead = document.getElementById('responseTableHead');
            tableHead.innerHTML = '<th class="th">Id</th><th class="th">Info</th>';
            columns.forEach(column => {
                const th = document.createElement('th');
                th.className = 'th';
                th.textContent = (column.label || column.name) + (column.required ? '*' : '');
                if (column.hint) th.title = column.hint;
                tableHead.appendChild(th);
            });

            // Build table rows from groups (sorted by order, order itself is skipped)
            const tableBody = document.getElementById('responseTableBody');
            tableBody.innerHTML = '';

            const sortedGroups = [...responseDataGroups].sort((a, b) => (a.order || 0) - (b.order || 0));

            sortedGroups.forEach(group => {
                const tr = document.createElement('tr');
                tr.dataset.group = group.id;

                const tdId = document.createElement('td');
                tdId.textContent = group.id;
                tdId.classList.add('tdId');

                const tdLabel = document.createElement('td');
                // preserve newlines from the label (FME sends literal \n)
                tdLabel.style.whiteSpace = 'pre-line';
                tdLabel.textContent = String(group.label || '').replace(/\\n/g, '\n');

                tr.appendChild(tdId);
                tr.appendChild(tdLabel);
                tableBody.appendChild(tr);

                columns.forEach(column => {
                    const td = document.createElement('td');
                    tr.appendChild(td);

                    // A field belongs to a group via field.group; fields without a group apply to all rows
                    const field = responseDataFields.find(f =>
                        f.name === column.name && (f.group == null || f.group === '' || String(f.group) === String(group.id))
                    );
                    if (!field) return;

                    td.dataset.field = field.name;
                    buildFieldCell(td, field, responseData);
                });
            });
 
    }

    // Find the field definition for a table cell (group-specific first, then group-less).
    function findFieldForCell(defs, groupId, name) {
        const fields = (defs && defs.fields) || [];
        return fields.find(f => f.name === name && String(f.group) === String(groupId))
            || fields.find(f => f.name === name && (f.group == null || f.group === ''))
            || { name: name };
    }

    async function sendResASInput(event) {
            event.preventDefault();

            const defs = currentResponseData || {};

            // Validate and collect every field cell per group for the second workspace
            let isValid = true;
            const values = [];
            const rows = document.querySelectorAll('#responseTableBody tr');
            rows.forEach(row => {
                const groupId = row.dataset.group;

                row.querySelectorAll('td[data-field]').forEach(td => {
                    const field = findFieldForCell(defs, groupId, td.dataset.field);
                    const valueEl = td.querySelector('.field-value');
                    const displayEl = td.querySelector('.field-display');
                    const value = valueEl ? valueEl.value : '';

                    if (isFieldValueValid(field, value)) {
                        if (displayEl) displayEl.classList.remove('outline_red2');
                    } else {
                        if (displayEl) displayEl.classList.add('outline_red2');
                        isValid = false;
                    }

                    values.push({
                        group: groupId,
                        name: field.name,
                        value: value
                    });
                });
            });

            if (!isValid) {
                return;
            }

            // INIT_JSON payload expected by the second FME workspace
            const payload = {
                sessionId: defs.sessionId || '',
                supplier: defs.supplier || '',
                sourceFileName: defs.sourceFileName || defs.sourceFile || '',
                values: values
            };

            console.log('Submission payload:', JSON.stringify(payload, null, 2));
 
            document.getElementById('mess1').style.display = 'block';
            document.getElementById('loading').style.display = 'flex';

            try {
                const target = defs.submitTarget || (currentResponseData && currentResponseData.submitTarget);
                const result = await submitToWorkspace(target, payload);
                console.log('Second workspace response:', result);
                handleSubmitResult(result);

                document.getElementById('screen2').style.display = 'none';
                document.getElementById('screen3').style.display = 'block';
            } catch (err) {
                console.error('Verzenden mislukt:', err);
                const errEl = document.getElementById('errorMessage');
                if (errEl) {
                    errEl.style.display = 'block';
                    errEl.innerHTML = 'Error... verzenden mislukt.<br/><div class="bold"> Neem contact op met Dirk-Jan of Job</div>';
                }
            } finally {
                document.getElementById('mess1').style.display = 'none';
                document.getElementById('loading').style.display = 'none';
            }
        }