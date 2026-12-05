# 08 · Brand — owner: Khalid

> ⚠️ **`references/` = drafts for inspiration only. The app and the pitch use files from `final/` only.**
> Until `final/` is filled, the frontend writes "حيّاك" as text in Noto Kufi Arabic instead of using an image.

## Folders
| Folder | Content | Status |
|---|---|---|
| `references/` | `Hayyak-Brand-Book-draft-v1.pdf` — first brand book draft (12 pages) | Draft · inspiration |
| `final/` | Final logo, icon and exports | **Empty — Khalid fills it** |

Source design files (Figma / AI / PSD) stay outside the repo. Link: ______

## Khalid's task
1. Review the draft brand book in `references/` and pick the direction to finalize (see "Directions" below).
2. Produce the final logo and export to `final/`:
   - [ ] `logo-primary.svg` (on dark green — the approved version) + `logo-primary.png` (1000 px wide)
   - [ ] `logo-saudi-green.svg`, `logo-gold.svg` (text and waves dark on gold, never white)
   - [ ] `wordmark.svg` (the word alone)
   - [ ] `icon-512.png`, `icon-192.png`, `icon-48.png` (small sizes: the word alone, no details)
   - [ ] `whatsapp-avatar.png` (waves + word + Sadu)
   - [ ] `favicon.svg`
3. If any color changes, update the palette below and tell Hisham to update `05-Frontend` theme tokens.
4. Keep every file under 50 MB.

## Current identity (from the draft brand book — starting point)

### Idea
"Hayyak" comes from the Saudi welcome *«حيّاك الله»*. Feel: official and trustworthy like national services, yet warm and welcoming. Visitors from every nationality must understand it **from shape and color before words**.
Personality: **national · welcoming · trustworthy · simple**.

### Logo (approved in the draft)
Kufi word "حيّاك" + three golden connection waves + descriptor "خدمة اتصال زوّار المملكة" + tagline between two gold lines + Sadu strip.
Approved background: **dark green**. Alternatives: Saudi green (national material), gold (campaigns).

### Colors
| Role | Name | Hex |
|---|---|---|
| Primary | Saudi green | `#006C35` |
| Accent | Gold | `#C9A227` (text on gold is always dark) |
| Background | White / Sand | `#FFFFFF` / `#F7F1E6` |
| Text & dark mode | Dark green | `#0B2E1E` |

**Line status colors (host dashboard)** — always paired with a text label or icon:
| Status | Hex |
|---|---|
| Active · يعمل | `#1F7A4D` |
| Low balance · رصيد منخفض | `#F2B33D` |
| Not activated · غير مفعّل | `#C2410C` |
| Suspended / no balance · موقوف | `#9F1D1D` |
| Phone off · الجوال مغلق | `#5E6470` |

### Fonts (all free on Google Fonts, commercial use OK)
| Use | Font |
|---|---|
| Logo | Noto Kufi Arabic 800 |
| Headings | Noto Kufi Arabic 600 |
| Body text | IBM Plex Sans Arabic 300–600 |
| Latin name "hayyak" (cubes direction) | Outfit 600 |

### Sadu pattern
Gold triangles + white diamonds between two dark lines (Sadu weaving is on UNESCO's intangible heritage list). **Divider strip only, never a full background.**

### Usage rules
- Clear space around the logo ≥ the height of the connection waves.
- Minimum size: full logo 160 px / 40 mm · word alone 80 px / 20 mm · icon 48 px.
- Don't: stretch or skew · use colors outside the palette · put white text on gold · place on busy photos · use Sadu as a full background · add shadows, glows or gradients.

## Directions still under study (not approved)
| Direction | Idea | Open point |
|---|---|---|
| National: letters built from columns | Letters made of equal-width rounded columns; the alef becomes a signal tower with gold waves; Sadu diamond in the kaf | Needs a readability review |
| Cubes | 3D cube columns like full signal bars + a flying gold diamond, Arabic + "hayyak" | Confirm the Latin spelling **"Hayyak"** (the team uses Hayyak everywhere) |

## Notes for alignment
- **Tagline:** the draft says «جوالك شغّال من أول لحظة»; the report and repo use the formal **«حيّاك.. جوالك يعمل من أول لحظة»**. Use the formal one in final files.
- **English tagline:** "No Visitor Left Offline" (official idea title).
- **File name:** the draft is named "Hayak"; the official spelling is **Hayyak**.
