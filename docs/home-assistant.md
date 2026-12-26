# Send the data from Home Assistant

A ready-made package that sends the output per month and day from the long-term statistics of Home Assistant to your own server over SSH.

You need:

- Home Assistant 2025.6 or newer.
- One sensor with the total output, the same as in the [Energy dashboard](https://www.home-assistant.io/docs/energy/faq/): `device_class: energy` and `state_class: total` or `total_increasing`. Wh and MWh are converted to kWh. If you only have power in W, first create an Integral helper. If several inverters have their own sensors, first create one sensor with their sum. History starts when such a helper is created.
- A server with SSH, `python3` and a web server.

```text
Home Assistant ──SSH, one JSON──> your server ──HTTPS──> widget in the browser
```

Home Assistant always starts the connection: no port of your home is open, and the server stores no token for it. The key can only replace one JSON file.

**1. Key.** On the machine with Home Assistant, in its configuration directory. Keep `.ssh/` out of Git.

```sh
install -d -m 0700 .ssh
ssh-keygen -q -t ed25519 -N '' -C solar-output -f .ssh/solar_output
cat .ssh/solar_output.pub
```

**2. Server.** As `root`, with the public key printed above in the first line:

```sh
key='ssh-ed25519 … solar-output'
useradd --system --no-create-home --home-dir /var/lib/solar-output --shell /bin/sh solar-output
install -d -m 0755 /var/lib/solar-output /var/lib/solar-output/.ssh
install -d -o solar-output -g solar-output -m 0755 /var/lib/solar-output/data
cat > /var/lib/solar-output/.ssh/authorized_keys <<EOF
restrict,command="umask 022; cd /var/lib/solar-output/data && printf %s \"\$SSH_ORIGINAL_COMMAND\" | head -c 65536 | python3 -I -m json.tool --compact > solar.json.tmp && { cmp -s solar.json.tmp solar.json || mv solar.json.tmp solar.json; }" $key
EOF
```

The key gives no shell, no reading and no port forwarding. The command takes up to 64 KB, which is enough for more than 20 years, checks that it is JSON and replaces the file only when the numbers change. Otherwise the time of the file would tell strangers whether your home is online. If `sshd_config` sets `AllowUsers` or `AllowGroups`, add `solar-output` there.

**3. Web server.** Publish this one path only. For Caddy:

```caddyfile
handle /data/solar.json {
	header Cache-Control no-cache
	file_server {
		root /var/lib/solar-output
	}
}
```

**4. Trust.** Run this on the server with your own domain, and save the line to `.ssh/solar_output_known_hosts` next to the key. Do not take it from `ssh-keyscan` without comparing the fingerprint.

```sh
awk '{print "example.com", $1, $2}' /etc/ssh/ssh_host_ed25519_key.pub
```

**5. Home Assistant.** Copy [`home-assistant/solar_output.yaml`](../home-assistant/solar_output.yaml) to your [packages](https://www.home-assistant.io/docs/configuration/packages/) directory. Replace `example.com`, `sensor.CHANGE_ME` and `since`, the first month to send. A month is sent only if the sensor has readings on its last day and on the last day of the month before, so the month in which the sensor was added is skipped. By default only completed months are sent; `publish_delay` [changes that](#how-fresh-the-numbers-are). Check the configuration and restart Home Assistant.

**6. First run.** Run the automation "Website - solar output" by hand and compare `/var/lib/solar-output/data/solar.json` on the server with the Energy dashboard. Then add the widget with `data-url="/data/solar.json"`.

## How fresh the numbers are

`publish_delay` in the package decides it. The widget shows whatever the file has, so nothing changes on your website.

| Value | What is sent |
|---|---|
| `month` | Completed months only. The default. |
| `7` | Also the current month, a week late |
| `1` | Also the current month, through yesterday |

Any number of days works; today is never sent. The smaller the delay, the easier it is to notice from the numbers that nobody is at home or that the power is out. The current month needs version 0.2.0 of the widget or newer, so update the website first.

## Disconnect

To disconnect, delete `/var/lib/solar-output/.ssh/authorized_keys` on the server. To hide the widget, delete `data/solar.json` as well.

Home Assistant keeps the long-term statistics in its database, so include it in your backups: the server stores only the latest file.

## Troubleshooting

If the numbers cannot be sent, Home Assistant shows a notification with an exit code. It disappears after the next successful run.

- **255**: the connection failed or the server refused the key.
- **Another code**: the command on the server failed. To see its message, run the same SSH command by hand.

**Nothing is sent and there is no notification.** The sensor has no statistics, or they end before the last month to send did. Look for the sensor in the statistics list of the developer tools.

**A gap in the chart after an outage.** The first reading after an outage holds several days, so it counts in the month but not as a day. If the sensor repeated its old value during the outage instead, correct the jump in the statistics list of the developer tools.

**A month is missing.** The sensor had no reading on the last day of that month or of the month before, so the exact total is unknown.

**The counter was reset.** A `total_increasing` sensor handles this itself. For other sensors, the month of the reset is left out if its statistics contain a negative change.

**A new inverter.** Give the new sensor the old `entity_id`, and the statistics will continue.
