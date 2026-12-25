# Virtual Airline Route Map

A dark, minimalist route-network app designed to be embedded in an existing Wix website. It uses:
- **Vercel** to host the app
- **Supabase** for database + administrator authentication
- **Leaflet + CARTO Dark Matter** for the interactive map

## What it does

- Public interactive route map with origin-airport, aircraft-type, and text-search filters.
- Airport markers and route lines based on real airport coordinates.
- Separate directional route entries (ORD → LHR and LHR → ORD are independent).
- Admin sign-in, route creation/deletion, and aircraft-type management.
- Multiple aircraft types can be assigned to one directional route.
- Wix embed URL uses `?embed=1`.

## 1. Create the Supabase project

1. Create a project at https://supabase.com.
2. Open **SQL Editor** and run the complete `supabase/schema.sql` file.
3. In **Authentication → Users**, create your administrator user. Disable public sign-ups in Authentication settings so visitors cannot create admin accounts.
4. In **Project Settings → API**, copy the Project URL and the publishable/anon key.

## 2. Import airport data

The app expects an `airports` table containing IATA codes and coordinates.

1. Download the current airports CSV from OurAirports: https://ourairports.com/data/
2. Use the `airports.csv` file.
3. In Supabase, open **Table Editor → airports → Import data from CSV**.
4. Map these columns:
   - `id`: leave blank if the importer supports generated values; otherwise use the included `supabase/import-airports.sql` approach.
   - `iata_code` ← `iata_code`
   - `name` ← `name`
   - `municipality` ← `municipality`
   - `country_name` ← `iso_country` (country code is acceptable in this field)
   - `latitude` ← `latitude_deg`
   - `longitude` ← `longitude_deg`
5. Import only rows with a non-empty `iata_code` and valid latitude/longitude. The unique constraint prevents duplicate IATA codes.

**Important:** OurAirports data is updated over time. Check its current license/attribution terms before redistributing the dataset. The app only stores the fields needed for airport lookup and map placement.

## 3. Configure and run locally

Install Node.js 20 or newer, then:

```bash
npm install
cp .env.example .env
```

Edit `.env`:

```env
VITE_SUPABASE_URL=https://dbqlzkcnnblkvwbbthuc.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_vEt9kN93dhbN5IfeyZZwBQ_Pk8nG3ug
```

Then run:

```bash
npm run dev
```

Open the local URL shown by Vite. The public map is the home page. Add `?admin=1` to open the admin sign-in.

## 4. Deploy to Vercel

1. Upload this project to a private GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Add the two environment variables from `.env` in Vercel project settings.
4. Deploy. Vercel will detect Vite automatically.
5. Your public map URL will look like `https://YOUR-APP.vercel.app/`.
6. Your admin dashboard URL will be `https://YOUR-APP.vercel.app/?admin=1`.

## 5. Embed in Wix

1. In the Wix editor, open the page where the route map should appear.
2. Choose **Add Elements → Embed Code → Embed HTML** (wording may vary by Wix editor).
3. Paste this, replacing the URL with your deployed app URL:

```html
<iframe
  src="https://YOUR-APP.vercel.app/?embed=1"
  title="Virtual airline route map"
  width="100%"
  height="750"
  style="border:0; border-radius:14px; overflow:hidden;"
  loading="lazy"
  allowfullscreen>
</iframe>
```

4. Resize the Wix embed element to the desired width and height, then publish.

## Admin workflow

1. Visit `https://YOUR-APP.vercel.app/?admin=1`.
2. Sign in using the administrator user created in Supabase.
3. Add aircraft types first (for example, Airbus A350-900, Boeing 787-9).
4. Add each directional route separately.
5. Select one or more aircraft types for that route.
6. The public map reads the same database, so changes appear on refresh.

## Database and security notes

- The Supabase anon/publishable key is intended to be used in browser apps. Do not put a Supabase service-role key in this project.
- Row Level Security (RLS) is enabled. Public visitors can read active route data and airport/aircraft reference data. Only authenticated users can write.
- For production, restrict administrator accounts to people you trust and enable MFA in Supabase.
- The map uses CARTO tiles and OpenStreetMap attribution. Internet access is required for map tiles and fonts.
- This starter uses straight route segments. A future enhancement can render geodesic/curved great-circle paths and add route colors/legends.

## Project structure

```text
src/
  App.jsx       Public map, filters, admin dashboard
  main.jsx      React entry point
  supabase.js   Supabase client
  styles.css    Dark responsive design
supabase/
  schema.sql    Database tables, RLS, policies
```
