# Run the image

How a Reflex [at home with keys](../specs/003-system-architecture/architecture.md#at-home-or-hosted) comes to a machine
of your own, such as a server in the house, and keeps whole log lines there.
[The image](../specs/003-system-architecture/architecture.md#the-image) needs Docker on x86-64, and nothing else.

1. Choose the machine: one that is always on, with an SSD, and that whatever writes the lines can reach.
   [What it needs](#what-it-needs) says how much room.
2. Choose its address, such as `https://192.168.1.20:8443`, or a name that your network knows.
   Its certificate names this address, so change it later only when you have to.
3. Make its key with `openssl rand -hex 32`, and keep that where you keep secrets.
4. Start it [on Unraid](#on-unraid) or [with Docker](#with-docker).
5. See in its log that it listens, and which fingerprint its certificate has.
6. Fetch its certificate from the folder of its data, `https/certificate.pem`, and hold its fingerprint against the log.
   Whatever talks to this Reflex trusts that file: `NODE_EXTRA_CA_CERTS` for Node, `--cacert` for curl.
7. Open an account, and write down both keys of the answer: it tells them once.

   ```bash
   curl --cacert certificate.pem --request PUT \
     --header "authorization: Bearer $REFLEX_KEY" https://192.168.1.20:8443/mona
   ```

8. Give a project its vocabulary, and send it a first line, with the key of the makers:

   ```bash
   at=https://192.168.1.20:8443/mona/harbour
   as_maker="authorization: Bearer $MAKERS_KEY"
   curl --cacert certificate.pem --header "$as_maker" --request PUT $at --data '{"users":"visits"}'
   curl --cacert certificate.pem --header "$as_maker" $at --data '{
     "place": "server", "version": "1.0.4", "by": "person", "runs": 1,
     "logs": [{"at": '"$(date +%s)"'000, "level": "error", "from": "api", "line": "no room for the Ada"}]
   }'
   ```

9. Read it back at `/mona/harbour/logs`, with the same key.
10. Restart the container, and read it once more.
11. To open its pages in a browser, let people [sign in](../specs/013-signing-in/signing-in.md) by an app of your own at
    GitHub, with `REFLEX_GITHUB_ID`, `REFLEX_GITHUB_SECRET` and `REFLEX_PEOPLE`.
    The callback of that app is the address with `/_/signed-in` behind it.

## With Docker

```bash
docker run --detach --name reflex --publish 8443:8443 --volume reflex:/reflex/data \
  --env REFLEX_ADDRESS=https://192.168.1.20:8443 --env REFLEX_KEY \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  --restart unless-stopped --stop-timeout 30 ghcr.io/webbertakken/reflex:latest
```

- `--env REFLEX_KEY` without a value takes it from your shell, so it stands in no history of commands.
- A folder in the place of the volume has to belong to user 99 and group 100.

## On Unraid

1. Open the terminal of Unraid, and put the template there:

   ```bash
   wget -O /boot/config/plugins/dockerMan/templates-user/my-reflex.xml \
     https://raw.githubusercontent.com/webbertakken/reflex/main/packages/worker/image/unraid.xml
   ```

2. Open Docker, press "Add Container", and choose `reflex` as the template.
3. Fill in the address and the key, and press "Apply".

- Unraid makes the folder of the data by itself, and gives it to the right user.
- "Check for Updates" and "Apply Update" on the page of Docker bring the newest image.
- `denied: denied` as it fetches the image means that this server still sends an old login to GHCR.
  The image needs none: `DOCKER_CONFIG=/tmp/no-login docker pull ghcr.io/webbertakken/reflex:latest` in its terminal
  fetches it without that login, and "Edit" and "Apply" at the container then start it.
  Keep the login: `docker logout` takes it from every other container whose image is private.
- The field of the key is hidden, and nothing can be copied out of it.
  `docker inspect reflex | grep REFLEX_KEY` in the terminal shows the key that it runs with.

## What it needs

| What                | How much                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------- |
| Port `8443`         | HTTPS, and nothing answers over HTTP                                                     |
| `/reflex/data`      | all that it keeps, on one volume that outlives the container                             |
| `REFLEX_KEY`        | 32 characters or more; it does not start without                                         |
| `REFLEX_ADDRESS`    | where you reach it, with `https://`; without it the certificate names this machine alone |
| Room on that volume | about 350 bytes a line, so 20 GB for 60 million lines                                    |

All else that it can be told is optional, and stands in
[what it is told when it starts](../specs/003-system-architecture/architecture.md#what-it-is-told-when-it-starts).

## A certificate of your own

- Put `certificate.pem` and `key.pem` into `https/` of the data, and restart the container.
- Reflex leaves a certificate alone that it did not make itself, so renewing that one is yours.
- It makes its own anew when `REFLEX_ADDRESS` names another host, or 30 days before it ends, at the next start.
  The key stays the same, but whatever trusts the file needs the new file.

## Gotchas

- Whoever reads the folder of the data reads every line, and the key of the certificate.
  Share it with nobody on the network.
- A newer Reflex changes its tables, and an older one refuses those.
  To be able to go back, copy the folder before you take a newer image.
- Copy the folder only while the container stands still, or the copy may be half of a change.
