import { GameEnv } from "@openfront/shared/configuration/Env";
import { ClientEnv } from "./ClientEnv";

// The account/shop API origin (api.<audience>). Lives apart from Api.ts so
// modules that Api.ts itself depends on (ServerList) can reach it without an
// import cycle; Api.ts re-exports both for its existing importers.

export function getApiBase() {
  const domainname = getAudience();

  if (domainname === "localhost") {
    const apiDomain = process.env.API_DOMAIN;
    if (apiDomain) {
      return `https://${apiDomain}`;
    }
    return localStorage.getItem("apiHost") ?? "http://localhost:8787";
  }

  // A standalone dev deployment serves its own API surface: the page host is
  // this server's own domain, so there is no api.<domain> for it. Answering
  // from the same origin keeps the backend health check honest (an unmatched
  // path is a 404, which counts as "reachable") instead of gating multiplayer
  // on a hostname that does not exist.
  if (
    ClientEnv.env() === GameEnv.Dev &&
    window.location.hostname === domainname
  ) {
    return window.location.origin;
  }

  return `https://api.${domainname}`;
}

export function getAudience() {
  // Sourced from BOOTSTRAP_CONFIG (server/desktop-injected) rather than
  // window.location, so the desktop app (app://openfront) targets real infra.
  return ClientEnv.jwtAudience();
}
