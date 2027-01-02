# The Worker at home with keys, as the image runs it: docs/specs/003-system-architecture/architecture.md, "The image".
# What names the Worker and its objects is as in ../wrangler.jsonc, so both can read the same data.
using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [
    (name = "reflex", worker = .reflex),
    (name = "data", disk = (path = "data", writable = true)),
  ],
  sockets = [
    (
      name = "https",
      address = "*:8443",
      service = "reflex",
      https = (
        tlsOptions = (
          keypair = (
            privateKey = embed "data/https/key.pem",
            certificateChain = embed "data/https/certificate.pem",
          ),
        ),
      ),
    ),
  ],
);

const reflex :Workerd.Worker = (
  modules = [
    (name = "worker.js", esModule = embed "worker.js"),
    (name = "shared.js", esModule = embed "shared.js"),
    (name = "at-the-door.js", esModule = embed "at-the-door.js"),
  ],
  compatibilityDate = "2026-12-01",
  bindings = [
    (name = "AT_HOME", text = "with keys"),
    (name = "REFLEX_KEY", fromEnvironment = "REFLEX_KEY"),
    (name = "REFLEX_ADDRESS", fromEnvironment = "REFLEX_ADDRESS"),
    (name = "REFLEX_LINES_DAYS", fromEnvironment = "REFLEX_LINES_DAYS"),
    (name = "REFLEX_LINES_GB", fromEnvironment = "REFLEX_LINES_GB"),
    (name = "REFLEX_FRAMED_BY", fromEnvironment = "REFLEX_FRAMED_BY"),
    (name = "REFLEX_GITHUB_ID", fromEnvironment = "REFLEX_GITHUB_ID"),
    (name = "REFLEX_GITHUB_SECRET", fromEnvironment = "REFLEX_GITHUB_SECRET"),
    (name = "REFLEX_PEOPLE", fromEnvironment = "REFLEX_PEOPLE"),
    (name = "REFLEX_OPEN", fromEnvironment = "REFLEX_OPEN"),
    (name = "PROJECT", durableObjectNamespace = "Project"),
    (name = "ACCOUNTS", durableObjectNamespace = "Accounts"),
  ],
  durableObjectNamespaces = [
    (className = "Project", uniqueKey = "reflex-Project", enableSql = true),
    (className = "Accounts", uniqueKey = "reflex-Accounts", enableSql = true),
  ],
  durableObjectStorage = (localDisk = "data"),
);
