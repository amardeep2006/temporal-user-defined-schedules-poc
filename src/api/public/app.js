let jobRegistry = {};

document.addEventListener('DOMContentLoaded', async () => {
  setupTabs();
  setupSpecToggles();
  await loadRegistry();
  loadSchedules();

  document.getElementById('jobType').addEventListener('change', handleJobTypeChange);
  document.getElementById('form-create').addEventListener('submit', handleFormSubmit);
  document.getElementById('btn-refresh').addEventListener('click', loadSchedules);
});

function setupTabs() {
  const btnCreate = document.getElementById('btn-create-tab');
  const btnList = document.getElementById('btn-list-tab');
  const viewCreate = document.getElementById('view-create');
  const viewList = document.getElementById('view-list');

  btnCreate.addEventListener('click', () => {
    btnCreate.classList.add('active');
    btnList.classList.remove('active');
    viewCreate.classList.add('active');
    viewList.classList.remove('active');
  });

  btnList.addEventListener('click', () => {
    btnList.classList.add('active');
    btnCreate.classList.remove('active');
    viewList.classList.add('active');
    viewCreate.classList.remove('active');
    loadSchedules();
  });
}

function setupSpecToggles() {
  const radios = document.querySelectorAll('input[name="specType"]');
  radios.forEach(r => {
    r.addEventListener('change', (e) => {
      document.querySelectorAll('.spec-config').forEach(el => el.classList.remove('active'));
      document.getElementById(`spec-${e.target.value}`).classList.add('active');
    });
  });

  // Default one-time to 5 mins from now
  const now = new Date();
  now.setMinutes(now.getMinutes() + 5);
  // datetime-local expects YYYY-MM-DDThh:mm
  const tzOffset = now.getTimezoneOffset() * 60000;
  const localISOTime = (new Date(now.getTime() - tzOffset)).toISOString().slice(0, 16);
  document.getElementById('runAt').value = localISOTime;
}

async function loadRegistry() {
  try {
    const res = await fetch('/api/registry');
    jobRegistry = await res.json();
    
    const select = document.getElementById('jobType');
    select.innerHTML = '<option value="" disabled selected>Select a job type</option>';
    
    for (const [key, entry] of Object.entries(jobRegistry)) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = entry.label;
      select.appendChild(opt);
    }
  } catch (err) {
    console.error('Failed to load registry:', err);
  }
}

function handleJobTypeChange(e) {
  const jobType = e.target.value;
  const entry = jobRegistry[jobType];
  if (!entry) return;

  document.getElementById('jobTypeDescription').textContent = entry.description;
  
  const container = document.getElementById('dynamic-fields-container');
  container.innerHTML = ''; // clear

  entry.fields.forEach(field => {
    const div = document.createElement('div');
    div.className = 'form-group';
    
    const label = document.createElement('label');
    label.htmlFor = `payload_${field.name}`;
    label.textContent = field.label;
    div.appendChild(label);

    if (field.type === 'select') {
      const select = document.createElement('select');
      select.id = `payload_${field.name}`;
      select.name = `payload_${field.name}`;
      select.required = field.required;
      field.options.forEach(optVal => {
        const opt = document.createElement('option');
        opt.value = optVal;
        opt.textContent = optVal;
        select.appendChild(opt);
      });
      div.appendChild(select);
    } else if (field.type === 'textarea') {
      const txt = document.createElement('textarea');
      txt.id = `payload_${field.name}`;
      txt.name = `payload_${field.name}`;
      txt.required = field.required;
      if (field.placeholder) txt.placeholder = field.placeholder;
      if (field.rows) txt.rows = field.rows;
      div.appendChild(txt);
    } else {
      const input = document.createElement('input');
      input.type = field.type;
      input.id = `payload_${field.name}`;
      input.name = `payload_${field.name}`;
      input.required = field.required;
      if (field.placeholder) input.placeholder = field.placeholder;
      div.appendChild(input);
    }

    container.appendChild(div);
  });
}

async function handleFormSubmit(e) {
  e.preventDefault();
  document.getElementById('form-error').textContent = '';

  const fd = new FormData(e.target);
  const specType = fd.get('specType');
  const jobType = fd.get('jobType');

  // Build the payload object dynamically based on registry
  const payload = {};
  if (jobType && jobRegistry[jobType]) {
    jobRegistry[jobType].fields.forEach(f => {
      payload[f.name] = fd.get(`payload_${f.name}`);
    });
  }

  // Build spec
  let spec;
  if (specType === 'one-time') {
    spec = { type: 'one-time', runAt: new Date(fd.get('runAt')).toISOString() };
  } else if (specType === 'cron') {
    spec = { type: 'cron', expression: fd.get('cronExpression') };
  } else if (specType === 'interval') {
    spec = { type: 'interval', value: parseInt(fd.get('intervalValue')), unit: fd.get('intervalUnit') };
  }

  const reqBody = {
    jobName: fd.get('jobName'),
    jobType,
    spec,
    payload,
  };

  try {
    const res = await fetch('/api/schedules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reqBody)
    });
    
    const data = await res.json();
    
    if (!res.ok) {
      document.getElementById('form-error').textContent = data.error + '\n' + JSON.stringify(data.details, null, 2);
    } else {
      alert(`Schedule Created!\nID: ${data.scheduleId}`);
      e.target.reset();
      document.getElementById('btn-list-tab').click(); // switch to list view
    }
  } catch (err) {
    document.getElementById('form-error').textContent = err.message;
  }
}

async function loadSchedules() {
  const tbody = document.querySelector('#schedules-table tbody');
  tbody.innerHTML = '<tr><td colspan="3">Loading...</td></tr>';
  
  try {
    const res = await fetch('/api/schedules');
    const list = await res.json();
    
    tbody.innerHTML = '';
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3">No schedules found.</td></tr>';
      return;
    }

    list.forEach(s => {
      const tr = document.createElement('tr');
      
      const note = s.info?.notes ? `<br><small>${s.info.notes}</small>` : '';
      
      tr.innerHTML = `
        <td><strong>${s.scheduleId}</strong>${note}</td>
        <td>Active</td>
        <td>
          <button class="btn-small" onclick="triggerSchedule('${s.scheduleId}')">Trigger Now</button>
          <button class="btn-small" style="color:red" onclick="deleteSchedule('${s.scheduleId}')">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="3" style="color:red">Failed to load: ${err.message}</td></tr>`;
  }
}

async function deleteSchedule(id) {
  if (!confirm(`Delete schedule ${id}?`)) return;
  await fetch(`/api/schedules/${id}`, { method: 'DELETE' });
  loadSchedules();
}

async function triggerSchedule(id) {
  await fetch(`/api/schedules/${id}/trigger`, { method: 'POST' });
  alert('Triggered manually');
}
