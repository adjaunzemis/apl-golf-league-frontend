# Dashboard redesign mockups

Design reference for the dashboard redesign ([#387](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/387)) and the scorecard approval feature ([#419](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/419)). It covers every page and dialog on the site. Each image shows the laptop size (1440×800) and, where there are any, the phone sizes (390×844).

- **Purple tags** name the PrimeNG component each part would use. They are not part of the design.
- **Dashed panels** are later phases.
- **Played matches** open their scorecard from anywhere on the row. The score is the real link, for keyboards and screen readers. The blue row on the flight page shows the hover look.
- All names, scores, fees and course pairings are made up.
- The issues are the source of truth where they differ from an image.

## Patterns

Pages that aren't shown here should follow the same patterns:

- A title strip at the top, then panels that fill the window. Long tables scroll or page inside their panel.
- A whole table row is a click target when it leads somewhere, with one real link inside it.
- Dialogs, popovers and drawers become full-height sheets on phones, with the main button fixed at the bottom.
- Labels sit above fields, and errors sit under them.
- Each panel loads, fails and retries by itself.

## Contents

**Main pages**

- [Flight page](#flight-page) (#393)
- [Flight page with five teams](#flight-page-with-five-teams) (#393)
- [Match scorecard drawer](#match-scorecard-drawer) (#393)
- [Flight details popover](#flight-details-popover) (#392)
- [Tournament details popover](#tournament-details-popover) (#392)
- [Officers popover](#officers-popover) (#392)
- [Rules and bylaws dialog](#rules-and-bylaws-dialog) (#392)
- [Team page](#team-page) (#394)
- [Golfer page](#golfer-page) (#395)
- [League home](#league-home) (#396)
- [Sign-ups: tournament team](#sign-ups-tournament-team) (#397)
- [Sign-ups: flight free agent, and choosing an event on a phone](#sign-ups-flight-free-agent-and-choosing-an-event-on-a-phone) (#397)
- [Tournament page](#tournament-page) (#398)

**Player pages and views**

- [Flight page: full season](#flight-page-full-season) (#393)
- [Flight page: substitutes](#flight-page-substitutes) (#393)
- [Flight page: golfer stats filters](#flight-page-golfer-stats-filters) (#393)
- [Playoff flight](#playoff-flight) (#417)
- [Tournament before it is played](#tournament-before-it-is-played) (#398)
- [Sign-ups: flight substitute](#sign-ups-flight-substitute) (#397)
- [Golfer list](#golfer-list) (#407)
- [Help menu, and the phone menus](#help-menu-and-the-phone-menus) (#406)
- [Admin menu](#admin-menu) (#406)
- [Register golfer](#register-golfer) (#408)
- [Pay league dues, and recording a payment](#pay-league-dues-and-recording-a-payment) (#408)
- [Pay tournament entry fees](#pay-tournament-entry-fees) (#408)
- [Print a match scorecard](#print-a-match-scorecard) (#409)
- [Print a scorecard for any golfers](#print-a-scorecard-for-any-golfers) (#409)
- [Loading panels](#loading-panels) (#390)
- [Empty and failed panels](#empty-and-failed-panels) (#390)

**Score entry and admin**

- [Post flight scores](#post-flight-scores) (#410)
- [Post tournament scores](#post-tournament-scores) (#411)
- [Qualifying scores](#qualifying-scores) (#412)
- [Payment records: league dues](#payment-records-league-dues) (#413)
- [Payment records: entry fees](#payment-records-entry-fees) (#413)
- [Payment records: email unpaid golfers](#payment-records-email-unpaid-golfers) (#413)
- [Season setup](#season-setup) (#414)
- [Add or edit an officer](#add-or-edit-an-officer) (#414)
- [New or edited flight](#new-or-edited-flight) (#415)
- [New or edited tournament](#new-or-edited-tournament) (#415)
- [Login](#login) (#416)
- [Manage users](#manage-users) (#416)
- [Maintenance](#maintenance) (#416)

**Score approval** (new feature, #419)

- [A golfer submits a card](#a-golfer-submits-a-card) (#420)
- [Until it is approved, everyone else sees](#until-it-is-approved-everyone-else-sees) (#420)
- [A secretary reviews a flight match](#a-secretary-reviews-a-flight-match) (#421)
- [A card is sent back](#a-card-is-sent-back) (#421)
- [An organizer reviews a tournament](#an-organizer-reviews-a-tournament) (#421)
- [A golfer contests a card](#a-golfer-contests-a-card) (#422)
- [A secretary decides](#a-secretary-decides) (#422)

## Flight page

Issue: [#393](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/393)

![Flight page, light mode](flight-light.png)

![Flight page, dark mode](flight-dark.png)

## Flight page with five teams

Issue: [#393](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/393)

![Flight page with five teams, light mode](flight-five-teams-light.png)

![Flight page with five teams, dark mode](flight-five-teams-dark.png)

## Match scorecard drawer

Issue: [#393](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/393)

![Match scorecard drawer, light mode](match-scorecard-light.png)

![Match scorecard drawer, dark mode](match-scorecard-dark.png)

## Flight details popover

Issue: [#392](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/392)

![Flight details popover, light mode](flight-details-light.png)

![Flight details popover, dark mode](flight-details-dark.png)

## Tournament details popover

Issue: [#392](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/392)

![Tournament details popover, light mode](tournament-details-light.png)

![Tournament details popover, dark mode](tournament-details-dark.png)

## Officers popover

Issue: [#392](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/392)

![Officers popover, light mode](officers-light.png)

![Officers popover, dark mode](officers-dark.png)

## Rules and bylaws dialog

Issue: [#392](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/392)

![Rules and bylaws dialog, light mode](rules-light.png)

![Rules and bylaws dialog, dark mode](rules-dark.png)

## Team page

Issue: [#394](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/394)

![Team page, light mode](team-light.png)

![Team page, dark mode](team-dark.png)

## Golfer page

Issue: [#395](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/395)

![Golfer page, light mode](golfer-light.png)

![Golfer page, dark mode](golfer-dark.png)

## League home

Issue: [#396](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/396)

![League home, light mode](league-home-light.png)

![League home, dark mode](league-home-dark.png)

## Sign-ups: tournament team

Issue: [#397](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/397)

![Sign-ups: tournament team, light mode](sign-ups-tournament-light.png)

![Sign-ups: tournament team, dark mode](sign-ups-tournament-dark.png)

## Sign-ups: flight free agent, and choosing an event on a phone

Issue: [#397](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/397)

![Sign-ups: flight free agent, and choosing an event on a phone, light mode](sign-ups-flight-light.png)

![Sign-ups: flight free agent, and choosing an event on a phone, dark mode](sign-ups-flight-dark.png)

## Tournament page

Issue: [#398](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/398)

![Tournament page, light mode](tournament-light.png)

![Tournament page, dark mode](tournament-dark.png)

## Flight page: full season

Issue: [#393](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/393)

![Flight page: full season, light mode](flight-season-light.png)

![Flight page: full season, dark mode](flight-season-dark.png)

## Flight page: substitutes

Issue: [#393](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/393)

![Flight page: substitutes, light mode](substitutes-light.png)

![Flight page: substitutes, dark mode](substitutes-dark.png)

## Flight page: golfer stats filters

Issue: [#393](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/393)

![Flight page: golfer stats filters, light mode](stats-filters-light.png)

![Flight page: golfer stats filters, dark mode](stats-filters-dark.png)

## Playoff flight

Issue: [#417](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/417)

![Playoff flight, light mode](playoffs-light.png)

![Playoff flight, dark mode](playoffs-dark.png)

## Tournament before it is played

Issue: [#398](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/398)

![Tournament before it is played, light mode](tournament-upcoming-light.png)

![Tournament before it is played, dark mode](tournament-upcoming-dark.png)

## Sign-ups: flight substitute

Issue: [#397](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/397)

![Sign-ups: flight substitute, light mode](sign-ups-substitute-light.png)

![Sign-ups: flight substitute, dark mode](sign-ups-substitute-dark.png)

## Golfer list

Issue: [#407](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/407)

![Golfer list, light mode](golfers-light.png)

![Golfer list, dark mode](golfers-dark.png)

## Help menu, and the phone menus

Issue: [#406](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/406)

![Help menu, and the phone menus, light mode](menu-help-light.png)

![Help menu, and the phone menus, dark mode](menu-help-dark.png)

## Admin menu

Issue: [#406](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/406)

![Admin menu, light mode](menu-admin-light.png)

![Admin menu, dark mode](menu-admin-dark.png)

## Register golfer

Issue: [#408](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/408)

![Register golfer, light mode](register-golfer-light.png)

![Register golfer, dark mode](register-golfer-dark.png)

## Pay league dues, and recording a payment

Issue: [#408](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/408)

![Pay league dues, and recording a payment, light mode](pay-dues-light.png)

![Pay league dues, and recording a payment, dark mode](pay-dues-dark.png)

## Pay tournament entry fees

Issue: [#408](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/408)

![Pay tournament entry fees, light mode](pay-entry-fees-light.png)

![Pay tournament entry fees, dark mode](pay-entry-fees-dark.png)

## Print a match scorecard

Issue: [#409](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/409)

![Print a match scorecard, light mode](print-scorecard-light.png)

![Print a match scorecard, dark mode](print-scorecard-dark.png)

## Print a scorecard for any golfers

Issue: [#409](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/409)

![Print a scorecard for any golfers, light mode](print-any-golfers-light.png)

![Print a scorecard for any golfers, dark mode](print-any-golfers-dark.png)

## Loading panels

Issue: [#390](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/390)

![Loading panels, light mode](loading-light.png)

![Loading panels, dark mode](loading-dark.png)

## Empty and failed panels

Issue: [#390](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/390)

![Empty and failed panels, light mode](empty-and-failed-light.png)

![Empty and failed panels, dark mode](empty-and-failed-dark.png)

## Post flight scores

Issue: [#410](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/410)

![Post flight scores, light mode](post-flight-scores-light.png)

![Post flight scores, dark mode](post-flight-scores-dark.png)

## Post tournament scores

Issue: [#411](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/411)

![Post tournament scores, light mode](post-tournament-scores-light.png)

![Post tournament scores, dark mode](post-tournament-scores-dark.png)

## Qualifying scores

Issue: [#412](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/412)

![Qualifying scores, light mode](qualifying-scores-light.png)

![Qualifying scores, dark mode](qualifying-scores-dark.png)

## Payment records: league dues

Issue: [#413](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/413)

![Payment records: league dues, light mode](payment-records-dues-light.png)

![Payment records: league dues, dark mode](payment-records-dues-dark.png)

## Payment records: entry fees

Issue: [#413](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/413)

![Payment records: entry fees, light mode](payment-records-fees-light.png)

![Payment records: entry fees, dark mode](payment-records-fees-dark.png)

## Payment records: email unpaid golfers

Issue: [#413](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/413)

![Payment records: email unpaid golfers, light mode](email-unpaid-light.png)

![Payment records: email unpaid golfers, dark mode](email-unpaid-dark.png)

## Season setup

Issue: [#414](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/414)

![Season setup, light mode](season-setup-light.png)

![Season setup, dark mode](season-setup-dark.png)

## Add or edit an officer

Issue: [#414](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/414)

![Add or edit an officer, light mode](officer-dialog-light.png)

![Add or edit an officer, dark mode](officer-dialog-dark.png)

## New or edited flight

Issue: [#415](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/415)

![New or edited flight, light mode](flight-form-light.png)

![New or edited flight, dark mode](flight-form-dark.png)

## New or edited tournament

Issue: [#415](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/415)

![New or edited tournament, light mode](tournament-form-light.png)

![New or edited tournament, dark mode](tournament-form-dark.png)

## Login

Issue: [#416](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/416)

![Login, light mode](login-light.png)

![Login, dark mode](login-dark.png)

## Manage users

Issue: [#416](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/416)

![Manage users, light mode](manage-users-light.png)

![Manage users, dark mode](manage-users-dark.png)

## Maintenance

Issue: [#416](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/416)

![Maintenance, light mode](maintenance-light.png)

![Maintenance, dark mode](maintenance-dark.png)

## A golfer submits a card

Issue: [#420](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/420)

![A golfer submits a card, light mode](approval-submit-light.png)

![A golfer submits a card, dark mode](approval-submit-dark.png)

## Until it is approved, everyone else sees

Issue: [#420](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/420)

![Until it is approved, everyone else sees, light mode](approval-pending-light.png)

![Until it is approved, everyone else sees, dark mode](approval-pending-dark.png)

## A secretary reviews a flight match

Issue: [#421](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/421)

![A secretary reviews a flight match, light mode](approval-review-light.png)

![A secretary reviews a flight match, dark mode](approval-review-dark.png)

## A card is sent back

Issue: [#421](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/421)

![A card is sent back, light mode](approval-send-back-light.png)

![A card is sent back, dark mode](approval-send-back-dark.png)

## An organizer reviews a tournament

Issue: [#421](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/421)

![An organizer reviews a tournament, light mode](approval-tournament-light.png)

![An organizer reviews a tournament, dark mode](approval-tournament-dark.png)

## A golfer contests a card

Issue: [#422](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/422)

![A golfer contests a card, light mode](contest-report-light.png)

![A golfer contests a card, dark mode](contest-report-dark.png)

## A secretary decides

Issue: [#422](https://github.com/adjaunzemis/apl-golf-league-frontend/issues/422)

![A secretary decides, light mode](contest-review-light.png)

![A secretary decides, dark mode](contest-review-dark.png)
