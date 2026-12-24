<p align="center"><img src="../brand/logo.png" width="175" alt="Karaca Connect Unofficial"></p>
<h1 align="center">Karaca Connect Unofficial</h1>
<p align="center"><strong>Tea, coffee and hot water. All in one card.</strong></p>
<p align="center">Control your Karaca Connect devices from Home Assistant. A compact, theme-aware dashboard card is included; no additional custom card or YAML required.</p>
<p align="center">
  <a href="https://github.com/Azadglr/karaca-connect-unofficial/releases/latest"><img alt="Latest release v1.0.7" src="https://img.shields.io/badge/release-v1.0.7-438E78?style=flat-square"></a>
  <img alt="Home Assistant 2025.3+" src="https://img.shields.io/badge/Home%20Assistant-2025.3%2B-41BDF5?style=flat-square">
  <img alt="HACS 2.0+" src="https://img.shields.io/badge/HACS-2.0%2B-41BDF5?style=flat-square">
</p>
<p align="center"><img src="images/karaca-card-showcase.png" alt="Karaca dashboard card 1.0.7 showing a sample boiling water state" width="570"></p>
<p align="center"><sub>High-resolution preview of the actual 1.0.7 card · Boiling water.</sub></p>
<p align="center"><a href="../README.md">Türkçe</a> · <a href="#installation">Installation</a> · <a href="#dashboard">Dashboard</a> · <a href="../CHANGELOG.md">Changelog</a></p>

> [!NOTE]
> Independent community project, not affiliated with, endorsed by, or supported by Karaca. The integration requires the Karaca Connect cloud API.

## Features

| Mode | Reported status examples |
| --- | --- |
| Tea brewing | Brewing, fresh tea, stale tea |
| Boiling water | Boiling, boiled |
| Filter coffee | Brewing coffee |
| Baby water | Baby water |

- Built-in dashboard card with real status, theme colors and native interaction feedback.
- Automatic device discovery and selection for one device; visual picker for several.
- Turkish-language status sensor, notifications, reminder and voice settings.
- Device-confirmed state; connection and command failures are not hidden.

**Tested model:** Karaca Çaysever Robotea Pro Connect 4in1 (`robotea4in1`). Other models have not been verified.

## Installation

[![Open HACS repository](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Azadglr&repository=karaca-connect-unofficial&category=integration)

1. Add this GitHub repository to HACS as an **Integration** custom repository.
2. Install **Karaca Connect Unofficial** and restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration**, sign in, and select your device where prompted. Each physical device has its own integration entry.

<details>
<summary>Manual installation and requirements</summary>

Copy [custom_components/karaca_connect](../custom_components/karaca_connect) into `/config/custom_components/`. Restart Home Assistant and add the integration. Minimum versions: Home Assistant **2025.3.0**, HACS **2.0.0**.

</details>

## Dashboard

<p align="center"><img src="images/karaca-dashboard-showcase.png" alt="Karaca dashboard card 1.0.7 showing a sample boiled water state" width="570"></p>
<p align="center"><sub>When boiling is complete, the status and accent color change. High-resolution preview of the actual card rendered with sample device states.</sub></p>

1. Edit your dashboard and choose **Add card → By card**.
2. Find **Karaca Çaycı** under community/custom cards.
3. One device is selected automatically; for several, use the visual selector. Supported newer Home Assistant versions can also suggest the card by entity.

No separate `button-card` or YAML setup is required. Existing dashboards are not automatically modified. Stable per-device identities allow entity renaming without breaking card selection.

## Latest release · 1.0.7

- Sections layout now uses content-sized height, removing excess space below the card while retaining normal spacing.
- Existing minimalist design, four modes, colors and command handling remain unchanged.
- Refreshed documentation with high-resolution card previews.

Update in HACS, restart Home Assistant, and refresh the browser. If a card was manually resized before, set its layout height to automatic. No removal or re-addition is required.

[Latest release](https://github.com/Azadglr/karaca-connect-unofficial/releases/latest) · [Full changelog](../CHANGELOG.md)

<details>
<summary>Legacy YAML card</summary>

The [manual animated dashboard example](dashboard-animated.yaml) remains available for existing installations. Keep the required `button-card` dependency if you still use that example. Adjust entity IDs to match your installation.

</details>

## Support and license

[Issues](https://github.com/Azadglr/karaca-connect-unofficial/issues) · [GitHub Sponsors](https://github.com/sponsors/Azadglr) · [ByNoGame](https://donate.bynogame.com/azadglr)

Remove passwords, access tokens and device IDs from shared logs. Licensed under [MIT](../LICENSE).
