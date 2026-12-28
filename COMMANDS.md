# KongRage • 82 commands

Owner means the actual server owner. Ticket actions have additional creator and department checks. Apply and event access include administrators.

## Moderation

| Command | Access | Description |
| --- | --- | --- |
| /ban user reason | admin | Ban a member |
| /kick user reason | mod | Remove a member |
| /timeout user minutes reason | mod | Temporarily restrict a member |
| /untimeout user | mod | Remove a timeout |
| /warn user reason | mod | Issue a warning |
| /warnings user | mod | List member warnings |
| /clearwarnings user | admin | Clear member warnings |
| /purge count | mod | Delete up to 100 recent messages |
| /slowmode seconds | mod | Set chat cooldown in seconds |
| /unban userid | admin | Revoke a server ban |
| /nickname user text | mod | Change a member nickname |
| /case caseid | mod | Look up a moderation case |
| /cases user | mod | Find recent moderation cases |
| /note user reason | mod | Add a private staff note |
| /softban user reason | admin | Remove a member and one day of messages |

## Tickets

| Command | Access | Description |
| --- | --- | --- |
| /ticket category | member | Open a private ticket |
| /claim  | member | Take responsibility for a ticket |
| /close  | member | Close this ticket |
| /reopen  | member | Reopen this ticket |
| /transcript  | member | Download ticket text |
| /rate stars | member | Rate support after closure |
| /tickets  | member | Show your open tickets |
| /ticketinfo  | member | Show current ticket details |

## Administration

| Command | Access | Description |
| --- | --- | --- |
| /resetserver | owner | Preview permanent rebuild and confirm with Delete & Rebuild within 60 seconds | 
| /setupserver  | owner | Preview the server setup |
| /lock  | admin | Lock this community chat |
| /unlock  | admin | Restore chat permissions |
| /announce text | admin | Publish a server announcement |
| /update text | admin | Publish a game update |
| /roadmap text | admin | Publish a roadmap item |
| /panel panel | admin | Restore or refresh a bot panel |
| /givebadge user badge | admin | Assign a community badge |
| /removebadge user badge | admin | Remove a community badge |
| /audit  | owner | Check for missing setup items |

## Levels

| Command | Access | Description |
| --- | --- | --- |
| /level | member | Show your level, total XP and progress towards the next level |
| /rank [user] | member | Show level and XP |
| /leaderboard  | member | Show top players by XP |
| /setxp user amount | admin | Set member XP |
| /addxp user amount | admin | Award member XP |
| /levels  | member | List level rewards |
| /synclevel  | member | Refresh your rank role |

## Bananas

| Command | Access | Description |
| --- | --- | --- |
| /daily  | member | Collect 100 bananas every day |
| /balance [user] | member | Show a banana balance |
| /shop  | member | Browse cosmetic rewards |
| /buy item | member | Purchase a profile decoration |
| /inventory  | member | List your decorations |
| /equip item | member | Wear a profile decoration |
| /richest  | member | Show top banana balances |
| /gift user amount | member | Send bananas to another player |

## Community

| Command | Access | Description |
| --- | --- | --- |
| /poll text | member | Start a yes or no vote |
| /suggest text | member | Post a suggestion |
| /lfg text | member | Find players |
| /bug text | member | Post a public bug report |
| /art text | member | Start a fan art post |
| /roles  | member | Choose region and notification roles |
| /roll  | member | Roll a die for fun |
| /coinflip  | member | Flip a coin for fun |
| /choose first second | member | Pick one of two options |
| /profile [user] | member | View a player profile |

## Security

| Command | Access | Description |
| --- | --- | --- |
| /automod mode | admin | Toggle automatic spam protection |
| /antispam count | admin | Set messages allowed per spam window |
| /verify  | public | Show the rules acceptance button |
| /security  | member | View current protection settings |
| /report  | member | Open a private player report |
| /staffreport  | member | Contact management privately |

## Applications

| Command | Access | Description |
| --- | --- | --- |
| /apply  | member | Apply for a staff position |
| /accept userid | apply | Approve a pending application |
| /deny userid | apply | Decline a pending application |
| /applications  | apply | List pending applications |
| /application  | member | Show your latest application status |

## Events

| Command | Access | Description |
| --- | --- | --- |
| /event text | event | Create an event with a date and time in its description |
| /schedule  | member | Show upcoming events |
| /join eventid | member | Join an event |
| /leave eventid | member | Leave an event |
| /cancelevent eventid | event | Cancel an event |

## Information

| Command | Access | Description |
| --- | --- | --- |
| /help  | public | Browse commands by category |
| /userinfo [user] | member | Inspect a member |
| /serverinfo  | member | View server statistics |
| /ping  | member | Show gateway latency |
| /avatar [user] | member | Show a member avatar |
| /botinfo  | member | Show bot statistics |
| /rules  | public | Read community rules |

