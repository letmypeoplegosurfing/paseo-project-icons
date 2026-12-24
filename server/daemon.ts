import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

// The plugin SDK can list projects but not change their icons. Paseo's own client can. This file
// connects it to the daemon that runs this plugin, over the socket that Paseo provides for
// programs of the same user on the same machine. No password or token is involved. The
// connection asks for two permissions only, and nothing but the two calls below uses it.

interface Icon {
  data: string;
  mimeType: string;
}

type IconSource = { type: "automatic" } | { type: "upload"; data: string };

/** The part of Paseo's client that is used here. */
interface DaemonClient {
  connect(): Promise<void>;
  close(): Promise<void>;
  getLastServerInfoMessage(): { serverId: string } | null;
  getProjectIcon(projectId: string): Promise<{ icon: Icon | null; error: string | null }>;
  setProjectIcon(projectId: string, source: IconSource): Promise<void>;
}

interface ClientModule {
  createHostClient(
    connection: string,
    config: {
      clientId: string;
      clientType: "cli";
      sessionPermissions: string[];
      connectTimeoutMs: number;
      reconnect: { enabled: boolean };
    },
  ): DaemonClient;
}

interface ControlModule {
  readDaemonInstance(home: string): Promise<{ ownerEndpoint?: string; serverId?: string | null } | null>;
}

const CONNECT_TIMEOUT_MS = 10_000;

/**
 * The home of the daemon that runs this plugin. Every daemon sets the variable for its plugins.
 * Without it there is no telling which daemon that is, so there is no default.
 */
export function paseoHome(): string {
  const home = process.env.PASEO_HOME;
  if (!home) throw new Error("PASEO_HOME is not set.");
  return home;
}

/** Loads a module of the running Paseo, so that it always matches the daemon. */
async function loadFromPaseo<T>(name: string): Promise<T> {
  const entry = process.argv[1];
  if (!entry) throw new Error("Paseo's own modules were not found.");
  return (await import(pathToFileURL(createRequire(entry).resolve(name)).href)) as T;
}

/** The ID by which apps know the daemon that runs this plugin. */
export async function ownHostId(): Promise<string> {
  const control = await loadFromPaseo<ControlModule>("@getpaseo/server/daemon-control");
  const instance = await control.readDaemonInstance(paseoHome());
  if (!instance?.serverId) throw new Error("The daemon has no ID yet.");
  return instance.serverId;
}

export interface Icons {
  /** The current picture as base64, or null if there is none. */
  read(projectId: string): Promise<string | null>;
  /** Sets a picture (base64), or null for the icon that Paseo picks. */
  write(projectId: string, picture: string | null): Promise<void>;
}

/**
 * Runs some work with a connection that exists only for as long as the work takes. `hostId` is
 * the host that the app means, if an app asked for the work.
 */
export async function withIcons<T>(
  hostId: string | null,
  work: (icons: Icons) => Promise<T>,
): Promise<T> {
  const [client, control] = await Promise.all([
    loadFromPaseo<ClientModule>("@getpaseo/client/node"),
    loadFromPaseo<ControlModule>("@getpaseo/server/daemon-control"),
  ]);
  const instance = await control.readDaemonInstance(paseoHome());
  const endpoint = instance?.ownerEndpoint;
  if (!endpoint) throw new Error("This version of Paseo offers no local connection.");
  const scheme = endpoint.startsWith("\\\\") ? "pipe" : "unix";
  const daemon = client.createHostClient(`${scheme}://${endpoint}`, {
    clientId: "paseo-project-icons",
    clientType: "cli",
    sessionPermissions: ["workspace.read", "workspace.manage"],
    connectTimeoutMs: CONNECT_TIMEOUT_MS,
    reconnect: { enabled: false },
  });
  try {
    await daemon.connect();
    const answered = daemon.getLastServerInfoMessage()?.serverId;
    if (!answered || answered !== instance.serverId || (hostId !== null && answered !== hostId)) {
      throw new Error("Another daemon answered on the local connection.");
    }
    return await work({
      async read(projectId) {
        const { icon, error } = await daemon.getProjectIcon(projectId);
        if (error) throw new Error(error);
        return icon?.data ?? null;
      },
      write: (projectId, picture) =>
        daemon.setProjectIcon(
          projectId,
          picture === null ? { type: "automatic" } : { type: "upload", data: picture },
        ),
    });
  } finally {
    await daemon.close().catch(() => {});
  }
}
