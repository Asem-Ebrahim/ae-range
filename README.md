# AE Range

A cyber defence lab that runs in the browser. You build a company network, let a simulated attack loose on it and try to stop it. Every decision gets measured by how much damage it prevented.

![An infected web shop under a glass cover, and the way the attacker took to the database](docs/defend.png)

It works in English and Arabic. Everything is simulated, so there's no malware, no scanning and no real system involved. You can use it in a classroom without worrying.

## What students do

1. **Watch.** Alerts come in, some from the attack and some from everyday work. They look the same until you investigate.
2. **Decide.** Isolate a device, disable an account, block an address, save evidence, rebuild, restore. You have 21 orders and a team of three, and every order takes time.
3. **Report.** How did the attacker get in, where, and did data leave?
4. **Learn.** The report shows what really happened, what each of your decisions was worth and what to work on next.

There are seven exercises ready to go, from a fake invoice at a school to a tampered update in a factory. Mistakes cost you what they'd cost in real life. Change a password while the computer is still infected and the attacker gets the new one too. Rush the cleanup and the backdoor stays.

## How decisions are measured

Give the same orders and the attack always ends the same way. That's what makes a fair comparison possible:

- **Damage prevented** is the difference between the attack without any defence and the attack with yours. The cost of your own outages counts against you.
- **The worth of one decision** comes from playing the whole attack again without it.
- **Response time** runs from the way in until the attack is noticed, and until the attacker gets no further.

| Part of the score | Points |
| --- | --- |
| Damage prevented | 40 |
| Decisions, right or needless | 25 |
| Response time | 20 |
| Cleanup and report | 15 |

Do nothing and you get 0. Pull every plug in the first minute and you stay below 35, because a company that can't work is losing too. I have tests for both.

## Build your own

Generate a network for a shop, a school, a clinic, a factory or a bank, then change whatever you want: zones, devices, people, connections. Build the attack out of 14 steps, each with its number in [MITRE ATT&CK](https://attack.mitre.org/). While you work, the page tells you whether the attack would succeed and where it would get stuck.

You can save a lab as a file or share it as a link. The whole lab is inside the link, so it doesn't need a server.

![Building a lab](docs/build.png)

## With a class

Everybody defends the same company at the same time. The teacher watches each student live and can save the results as a table.

```
npm install
npm run build
npm start -- --lan
```

You need [Node.js](https://nodejs.org) 24 or newer. The server prints one address for the teacher and one for the students, who join with a code. Without `--lan` only your own computer can connect.

The server doesn't trust any score a browser sends. It keeps each student's orders and works out the score itself, so editing the page won't help anyone. There's no database, so when you stop it the class is gone. The connection isn't encrypted either, so use it on a network you trust.

## How it is built

| Part | What it does |
| --- | --- |
| `engine` | The simulation, the score, the network generator and the hints. Plain TypeScript without any dependency |
| `web` | The page. Preact for the panels, Three.js and GLSL for the table |
| `server` | The classroom server. Only what Node.js brings along |

The same engine runs in the browser and on the server. [DECISIONS.md](DECISIONS.md) has the rest.

```
npm test
npm run check
```

## What it is not

I picked the numbers so the priorities come out right. They're not a forecast for a real company. The attacker follows a plan and reacts to you, but won't invent new tricks. You'll practise deciding under pressure here, and you won't learn any particular security product.

## License

MIT, © 2026 Asem Ebrahim
