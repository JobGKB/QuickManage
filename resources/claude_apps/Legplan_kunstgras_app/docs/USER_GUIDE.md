# Gebruikershandleiding – Legplan kunstgras

Met dit programma teken je op een pdf-tekening de kunstgrasvlakken in. Het programma
berekent hoe de banen liggen, hoeveel kunstgras je nodig hebt en hoe je de rollen
het beste kunt snijden. Je tekening blijft op je eigen computer.

Deze handleiding open je in het programma met de knop **Help** rechts in de titelbalk of met **F1**.

## 1. Tekening openen

- Sleep een pdf naar het venster, of klik op **Pdf hierheen slepen** in de titelbalk.
- Heeft de pdf meer pagina's, kies dan de pagina in de keuzelijst ernaast.
- Vul eventueel **Projectcode** en **Omschrijving** in; die komen op de uitvoer.

## 2. Schaal instellen (tabblad *Meten*)

Zonder schaal kan het programma niet rekenen. Kies één van de twee manieren:

- **Schaal 1:N** – vul het schaalgetal in en klik *Schaal toepassen*. Dit klopt alleen als de
  pdf op ware papiergrootte is gemaakt.
- **Kalibreren** (nauwkeuriger) – klik *Maat meten op tekening*, klik het begin- en eindpunt
  van een bekende maat (bijv. de veldlengte), vul de werkelijke lengte in en klik *Kalibreren*.

Onder *Huidige schaal* zie je de ingestelde schaal.

## 3. Vlakken tekenen

1. Klik **Tekenen** in de titelbalk.
2. Klik de hoekpunten van de speelondergrond aan. Bij de cursor zie je de lengte van de zijde.
3. Sluit het vlak door op het eerste punt te klikken, te dubbelklikken of op **Enter** te drukken.

Handig tijdens het tekenen:

| Toets | Werking |
|---|---|
| Shift ingedrukt | haakse hoeken (90°) |
| Backspace | laatste punt weg |
| Esc | tekenen stoppen |
| Ctrl ingedrukt | snappen tijdelijk uit |
| F3 | snappen aan/uit |
| F1 | deze handleiding openen |
| Spatie + slepen, of rechtermuisknop slepen | beeld verschuiven |
| Scrollwiel | zoomen |

**Snappen**: de cursor springt naar punten in de tekening. Het blauwe symbool laat zien waarop:
vierkant = eindpunt of hoekpunt, kruis = snijpunt, driehoek = midden van een lijn,
zandloper = op een lijn. In het tabblad *Meten* kies je welke soorten snappen aan staan en
hoe groot de vangafstand is.

## 4. Vlakken aanpassen

- **Selecteren**: klik in een vlak (in de modus *Selecteren*), of klik op de kaart van het vlak rechts.
- **Punten bewerken**: sleep een hoekpunt; dubbelklik op een zijde voegt een punt toe;
  **Alt + klik** op een punt verwijdert het.
- **Wissen**: selecteer het vlak en klik *Wissen* of druk op **Delete**.

## 5. Legplan instellen (tabblad *Legplan*)

Bovenaan staat voor welk vlak je de instellingen wijzigt. Zonder geselecteerd vlak gelden ze
voor **nieuwe vlakken**.

| Instelling | Betekenis |
|---|---|
| Baanbreedte | breedte van de rol |
| Snijmarge per baaneinde | extra lengte aan elk einde van een baan |
| Rollengte | lengte van een rol; 0 = geen rolindeling |
| Richting | richting van de banen in graden, met de klok mee |
| −1° / +1° / Haaks | richting bijstellen of 90° draaien |
| Op zijde | klik daarna een zijde van het vlak: de banen lopen er evenwijdig aan |
| Minste snijverlies zoeken | het programma zoekt de richting en verschuiving met het minste afval |
| Verschuiving | banen dwars verschuiven |

## 6. Hoeveelheden (rechterpaneel)

- **Totaal project**: bruto, netto en snijverlies van alle vlakken.
- Per vlak een kaart; klik erop voor de details: tabel met baanstukken en het **snijplan**
  (welk stuk uit welke rol). Bruine stukken zijn langer dan een rol en hebben een dwarsnaad.
- Met de knoppen *◧ Gegevens* en *Hoeveelheden ◨* verberg of toon je de zijpanelen.

## 7. Pdf’s maken

1. Kies onder **Uitvoer** de naam van de laag en de plek van het titelblok.
2. Klik **Pdf’s maken**.

Je krijgt:

- `<tekening>_legplan.pdf` – de oorspronkelijke tekening met het legplan en het titelblok.
  Het legplan staat in een eigen laag die je in Bluebeam Revu of Acrobat aan en uit kunt zetten.
- `<tekening>_legplan_vlak1.pdf`, `…vlak2.pdf`, … – per vlak een A4 met uitsnede,
  hoeveelheden, baanstukken en snijplan.

De bestanden worden gedownload en staan ook onder *Gemaakte bestanden*. Vraagt de browser of
de site meerdere bestanden mag downloaden, kies dan **Toestaan**.

## 8. Vragen en problemen

| Probleem | Oplossing |
|---|---|
| “De pdf-lezer kon niet laden” | Pagina herladen; blijft het, neem contact op met beheer (bibliotheken ontbreken op de server). |
| “Deze pdf kon niet worden gelezen” | Pdf is beveiligd of beschadigd. Opnieuw afdrukken naar pdf en het opnieuw proberen. |
| Snappen werkt niet op de tekening | De pdf is gescand (geen lijnen). Snappen werkt dan alleen op vlakken. |
| Hoeveelheden kloppen niet | Controleer de schaal; kalibreer op een lange, bekende maat. |
| Getekende vlakken weg na herladen | Vlakken worden (nog) niet bewaard. Maak eerst de pdf’s. |
