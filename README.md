# A@W diamond cube: setup guide

A browser visualisation of the letters **A @ W** as animated dots on an LED cube standing on its corner. Every sticker a visitor places (saved in Supabase) colours one dot live.

It's plain HTML, CSS and JavaScript, so there is nothing to install or build.

## Requirements

- A recent desktop browser (Chrome, Edge, Firefox or Safari) with WebGL
- [VS Code](https://code.visualstudio.com/) with the **Live Server** extension, or any other static web server
- Git
- Access to the project's Supabase database (URL + publishable/anon key)

## 1. Get the code

```bash
git clone <repo-url>
cd square
```

## 2. Connect the database

The page reads its Supabase settings from `js/supabase.local.js`. If the file isn't there, create it:

```js
/* Local Supabase settings */
const SUPABASE = {
    url: 'https://<your-project>.supabase.co',
    anonKey: '<your publishable / anon key>',
    // optional, these are the defaults:
    // table: 'dots',
    // colourTable: 'colors',
};
```

Find the URL and key in Supabase under **Project Settings → API**. Only ever use the **publishable (anon)** key here, never the `service_role` key: this file is loaded in the browser and anyone can read it.

### What the database needs

| Table    | Columns the page reads | Example                         |
|----------|------------------------|---------------------------------|
| `dots`   | `id`, `color`          | `42`, `purple`                  |
| `colors` | `color`, `hex`         | `purple`, `#7A5CFF`             |

- `dots`: one row per sticker. `id` must increase, because the page asks for rows with an `id` higher than the last one it has seen. `color` is a name from the `colors` table, or a hex code like `#7A5CFF`.
- `colors`: maps colour names to hex codes. If this table can't be read, the page falls back to built-in values for purple, pink, yellowgreen, teal and orange.
- The **anon** role needs **read (SELECT)** access to both tables. If Row Level Security is on, add a read policy for `anon`.

## 3. Run it

**With Live Server:** open the `square` folder in VS Code, right-click `start.html` and choose **Open with Live Server**. The project sets the port to **5502**, so the page opens at `http://127.0.0.1:5502/start.html`.

**Without VS Code:**

```bash
python3 -m http.server 5502
# then open http://localhost:5502/start.html
```

Don't open the file by double-clicking it (`file://`). Use a local server.

## 4. Check that it works

The side panel shows the status of the database:

| Status text                                         | Meaning                                         |
|-----------------------------------------------------|-------------------------------------------------|
| *Connecting to the database…*                       | Loading                                          |
| *Live: new stickers appear as they are added.*      | Connected. The page checks for new rows every 2 s. |
| *No connection to the database, trying again…*      | Wrong URL or key, no read access, or offline    |
| *No Supabase settings (js/supabase.local.js).*      | The settings file is missing                    |

To test, add a row to `dots` (for example `color = purple`). A dot should take that colour within a few seconds. The **Visitors** counter goes up by one.

## Using the page

- **Drag** to walk around the cube, **scroll** to zoom and **double-click** to start the auto-spin again.
- **View:** *Diamond cube* (3D) or *Unfolded faces* (the flat 2D faces).
- **Bottom 3 faces:** *Flocking streams*, *The letters again* or *Dark (off)*.
- **Start the morning again:** replays the build-up of the letters. The colours from the database stay.

## Troubleshooting

- **Black screen or no cube:** check the browser console (F12). WebGL must be enabled.
- **Dots stay grey:** the `color` value isn't in the `colors` table. The console shows *Unknown sticker colour*. Add it to `colors` or use a hex code.
- **Error 401 or 403 in the console:** wrong key, or Row Level Security is blocking anon reads.
- **Slow on a laptop:** nine animations run at the same time. Close other tabs or use the *Dark (off)* bottom option.

## More information

For how the code is organised (which file does what and how the parts work together), see [claude.README.md](claude.README.md).
