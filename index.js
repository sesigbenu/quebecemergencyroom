const express = require('express');
const bodyParser = require('body-parser');
const supabaseClient = require('@supabase/supabase-js');
const dotenv = require('dotenv');

const app = express();
const port = 3000;
dotenv.config();

app.use(bodyParser.json());
app.use(express.static(__dirname + '/public'));

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = supabaseClient.createClient(supabaseUrl, supabaseKey);

const API = 'https://sante.handled.tools/api';


async function getJson(path) {
  const response = await fetch(API + path);
  if (!response.ok) {
    throw new Error(`Urgences Quebec API returned ${response.status}`);
  }
  return response.json();
}

app.get('/', (req, res) => {
  res.sendFile('public/home.html', { root: __dirname });
});

// Should display live map I think 

app.get('/api/hospitals', async (req, res) => {
  console.log('Attempting to get hospitals');
  try {
    const [now, facilities] = await Promise.all([
      getJson('/now'),
      getJson('/facilities'),
    ]);

    const locations = {};
    facilities.rows.forEach((f) => {
      locations[f.id] = f;
    });

    const rows = now.rows.map((hospital) => {
      const facility = locations[hospital.id] || {};
      return { ...hospital, lat: facility.lat, lng: facility.lng, address: facility.address };
    });

    res.json({ updatedAt: now.updatedAt, rows: rows });
  } catch (error) {
    console.log(`Error: ${error.message}`);
    res.statusCode = 502;
    res.json({ message: 'Could not load hospital data' });
  }
});

// walk in clinics

app.get('/api/clinics', async (req, res) => {
  console.log('Attempting to get walk-in clinics');
  try {
    const data = await getJson('/cliniques');
    const clinics = data.snap.clinics.map((c) => ({
      name: c.name,
      rts: c.rts,
      rtsName: c.rtsName,
    }));
    res.json(clinics);
  } catch (error) {
    console.log(`Error: ${error.message}`);
    res.statusCode = 502;
    res.json({ message: 'Could not load clinic data' });
  }
});

// Last 7 days of data 

app.get('/api/history/:id', async (req, res) => {
  console.log(`Attempting to get history for ${req.params.id}`);
  if (!/^\d+$/.test(req.params.id)) {
    res.statusCode = 400;
    res.json({ message: 'Invalid hospital id' });
    return;
  }
  try {
    const data = await getJson(`/facility/${req.params.id}/history?days=7&bucket=hour`);
    res.json(data);
  } catch (error) {
    console.log(`Error: ${error.message}`);
    res.statusCode = 502;
    res.json({ message: 'Could not load history data' });
  }
});

// DATABASE READ: saved hospitals
app.get('/api/saved', async (req, res) => {
  console.log('Attempting to get saved hospitals');

  const { data, error } = await supabase
    .from('saved_hospitals')
    .select()
    .order('created_at', { ascending: false });

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: 'An error occurred when attempting to retrieve your data',
    });
  } else {
    console.log(`Recieved Data: ${JSON.stringify(data)}`);
    res.json(data);
  }
});

// DATABASE WRITE: save a hospital
app.post('/api/saved', async (req, res) => {
  console.log('Attempting to save hospital');
  console.log(`Request: ${JSON.stringify(req.body)}`);

  const { hospital_id, hospital_name, occ_pct } = req.body;

  if (!hospital_id || !hospital_name) {
    res.statusCode = 400;
    res.json({ message: 'hospital_id and hospital_name are required' });
    return;
  }

  const { data, error } = await supabase
    .from('saved_hospitals')
    .upsert([{ hospital_id, hospital_name, occ_pct }], { onConflict: 'hospital_id' })
    .select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: 'An error occurred when attempting to save your data',
    });
  } else {
    console.log(`Saved Data: ${JSON.stringify(data)}`);
    res.json(data);
  }
});

app.listen(port, () => {
  console.log(`App is available on port: ${port}`);
});