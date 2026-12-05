# The phone app looks like your camera

Pick your main camera (setup, or Cameras in the menu) and the phone app takes after that maker's
own menus: not only the colours, the **structure**: where the tabs are, how pages are numbered,
how a row shows its value, how the cursor looks, what the quick menu is. What each page holds and
what each row does is the same in every look. All drawings are Shooty's own, in the spirit of each
maker's menus: no logos, no copied artwork, no makers' fonts.

Code: `apps/mobile/src/brand/` (`themes.ts` colours and type, `Menu.tsx` the menus, `Quick.tsx`
the quick menus, `types.ts` the shared model: pages of rows, free content, a main action, tiles).

## Same in every look

The **tabs are always along the bottom** (where the thumb is) and the page's **main action (Start)
always sits just above them**, fixed; only the list scrolls. Each look keeps its own way of marking
the current tab, its page header, rows, cursor and help line.

## What each look has

### Canon (EOS R menus)
- A row of **icon tabs across the top**; the current tab is a **red box**, a red line under the row.
- **Page numbers** under the tabs (1 2 3…); the current number in a dark red box. **Six rows a page.**
- Each row: the name, and **the value in a second column** (not at the edge).
- The cursor: a **red frame** around the whole row.
- A **help line** at the bottom for the row under the cursor (no descriptions in the rows).
- The main action as the **SET** key: a white-framed bar with a boxed SET.

### Nikon (Z menus)
- A **column of icons on the left**, a grey line beside it; the current tab on a **tan block**.
- The page's **name centred at the top, in capitals**.
- Every row is **two cells**: the name, and **a value cell on the right** ("--" when there's none, ON / OFF).
- The cursor: the name cell **yellow**, the value cell **amber**, black text.
- A thin **scroll bar** on the right; a **?** help line at the bottom.
- The main action as a yellow row with **OK** in its value cell.
- **Quick menu (i menu):** two rows of six tiles, the current one framed in **yellow**; its name
  (yellow) and value on top.

### Sony (α menus)
- **Category icons across the top**, the current one on a coloured block.
- The page title with **‹ 1/4 ›** on the right.
- Choices **numbered ① ② ③**; values on the right in orange.
- The cursor: an **orange bar**, white text.
- At the bottom: **page squares** (the current one orange) and boxed **? / MENU ↩** hints.
- The main action as a **framed OK box**, centred.
- **Quick menu (Fn):** two rows of six cells, the current cell **filled orange**; its name on the
  left and its value (orange) on the right, on a dark band above.

### Fujifilm (X menus)
- A **title bar in capitals** with the page count (1/3).
- A **column of categories on the left**, each an icon with a short name under it (SHOOT, SET UP…);
  the current one light.
- Rows in **capitals**; the cursor a **light grey bar** with dark text.
- At the bottom: **◀ BACK** and **OK SET**.
- **Quick menu (Q):** a **4 × 4 grid** of tiles over the bottom of the picture, the current one lit;
  its name in capitals along the bottom.

### Panasonic (LUMIX menus)
- On the left, **two columns**: the tab icons, and next to them **the tab's page numbers**.
- The page title in capitals; rows in capitals with values on the right.
- The cursor: a **blue bar**.
- The main action as a blue bar with a boxed **MENU/SET**.
- **Quick menu (Q):** **one strip of icons** along the bottom, the current one **raised in blue**,
  its name above.

### Shooty (any other camera, or none)
- One quiet list: every page as a section under a small label, descriptions under the rows, a red
  frame for the chosen row, the red START bar; four large tiles in the session.

## The session screen (all looks)
Like the camera's live view: **REC** (blinking) and the running time at the top, the counters
(places, markers, clock syncs, GPS) on the right, the frame marks of the look (corners, a focus
bracket, or Fujifilm's grid) around the character. At the bottom, **four big buttons**, two by two
(This place, Marker, Sync camera, Stop), so it's obvious what can be pressed: Liquid Glass on
iPhones with iOS 26, raised panels elsewhere, in the look's type, corners and accent, with their
count in the corner; Stop in recording red. (The cameras' own quick menus, Q / i / Fn, were tried
first: on a phone, four clear buttons work better.)

In menus, rows that open or do something end with **›**; rows you pick from show **✓** on the
picked one; rows that only tell something are quieter.

## Still to compare with real cameras
- Exact proportions, sizes and spacings against each maker's current bodies (EOS R5 / R6, Z6 III /
  Zf, α7 IV / α1, X-T5 / X-H2, S5 II).
- Sony's newer vertical-tab menus (α7 IV, α1) as a second Sony look.
- OM System and Leica looks.
