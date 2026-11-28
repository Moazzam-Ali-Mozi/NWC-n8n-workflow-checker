# NWC QA workflow matrix

The live checker includes ten synthetic workflow scenarios. Each has a clean version and a matching version with one intentional defect. Choose a scenario on the home page, load either version, then select **Check workflow**.

| # | Workflow scenario | Clean result | Intentional defect in the paired version |
| --- | --- | --- | --- |
| 1 | Appointment scheduling | No findings | Connection points to a missing node |
| 2 | Support ticket routing | No findings | Connections name a missing source node |
| 3 | Lead capture and CRM sync | No findings | An unconnected node is added |
| 4 | Invoice reminders | No findings | A duplicate node name is added |
| 5 | Customer feedback processing | No findings | Two nodes share an ID |
| 6 | Low-stock alert | No findings | A clearly synthetic secret-like value is added |
| 7 | Daily sales report | No findings | Retry is disabled on an email node |
| 8 | Calendar booking | No findings | A node name is blank |
| 9 | PDF intake and extraction | No findings | A connection is missing its destination name |
| 10 | New-hire onboarding | No findings | Node-level error handling settings are removed |

The secret-like value in scenario 6 is synthetic QA text, not a working API credential. NWC reports only its field path and must not display the value.

These cases exercise NWC's static checks. They are not connected to real email, calendar, CRM, inventory, or support services, and they do not execute in an n8n instance. Run the automated checks with `npm test`.
