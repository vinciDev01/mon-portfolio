import * as dns from 'dns';
import * as https from 'https';
import { BlockList, isIP } from 'net';
import type { LookupFunction } from 'net';

/**
 * Le serveur va chercher lui-meme une image dont on a colle l'URL, une seule
 * fois, pour la stocker comme un fichier televerse. Aller chercher une URL
 * fournie de l'exterieur expose a la falsification de requete cote serveur
 * (SSRF) : on pourrait lui faire joindre une adresse interne (la base, les
 * metadonnees du cloud en 169.254.169.254...). D'ou les garde-fous :
 *
 * - HTTPS seulement, port standard, sans identifiants dans l'URL ;
 * - l'adresse REELLEMENT jointe est verifiee au moment de la connexion (et a
 *   chaque redirection) : un nom qui resout vers une adresse interne, ou qui
 *   change de reponse entre deux resolutions, est refuse ;
 * - trois redirections au plus, delai total et taille bornes, et une reponse
 *   qui doit se dire image ;
 * - vie privee : ni Referer, ni cookie, un User-Agent generique qui ne dit
 *   rien du site, et les parametres de suivi (utm_*, fbclid...) retires de
 *   l'URL avant l'envoi. L'URL d'origine n'est pas conservee.
 */

/** Une erreur a montrer telle quelle a l'administrateur. */
export class ErreurImport extends Error {}

export const URL_MAX = 2048;
export const OCTETS_MAX = 8 * 1024 * 1024;
export const DELAI_MS = 10_000;
export const REDIRECTIONS_MAX = 3;

const interdites = new BlockList();
for (const [reseau, prefixe] of [
  ['0.0.0.0', 8], // « ce reseau »
  ['10.0.0.0', 8], // prive
  ['100.64.0.0', 10], // NAT des operateurs
  ['127.0.0.0', 8], // boucle locale
  ['169.254.0.0', 16], // lien local, metadonnees cloud
  ['172.16.0.0', 12], // prive
  ['192.0.0.0', 24], // reserve IETF
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // relais 6to4
  ['192.168.0.0', 16], // prive
  ['198.18.0.0', 15], // bancs d'essai
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multidiffusion
  ['240.0.0.0', 4], // reserve, diffusion comprise
] as const) {
  interdites.addSubnet(reseau, prefixe, 'ipv4');
}
for (const [reseau, prefixe] of [
  ['::', 128], // non specifiee
  ['::1', 128], // boucle locale
  ['64:ff9b::', 96], // NAT64 : une IPv4 deguisee
  ['100::', 64], // a jeter
  ['2001::', 32], // Teredo : une IPv4 deguisee
  ['2001:db8::', 32], // documentation
  ['2002::', 16], // 6to4 : une IPv4 deguisee
  ['fc00::', 7], // privee
  ['fe80::', 10], // lien local
  ['ff00::', 8], // multidiffusion
] as const) {
  interdites.addSubnet(reseau, prefixe, 'ipv6');
}

/** Vrai pour toute adresse que le serveur ne doit pas joindre : interne,
 *  reservee, ou qui n'est pas une adresse IP. */
export function adresseInterdite(ip: string): boolean {
  const famille = isIP(ip);
  if (famille === 0) return true;
  if (famille === 4) return interdites.check(ip, 'ipv4');
  // Une IPv4 ecrite en IPv6 (::ffff:10.0.0.1) : on juge l'IPv4.
  const mappee = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mappee) return adresseInterdite(mappee[1]);
  if (/^::ffff:/i.test(ip)) return true;
  return interdites.check(ip, 'ipv6');
}

/** Les parametres qui ne servent qu'a suivre le visiteur. */
const SUIVI =
  /^(utm_\w+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|_ga|yclid)$/i;

/**
 * Valide l'URL collee et la nettoie : HTTPS, port standard, pas
 * d'identifiants, pas d'adresse interne ecrite en dur, sans parametres de
 * suivi ni fragment.
 */
export function preparerUrl(texte: string): URL {
  const brut = texte.trim();
  if (brut.length > URL_MAX) throw new ErreurImport('URL trop longue.');
  let url: URL;
  try {
    url = new URL(brut);
  } catch {
    throw new ErreurImport('URL invalide.');
  }
  if (url.protocol !== 'https:') {
    throw new ErreurImport("L'URL doit commencer par https://.");
  }
  if (url.username || url.password) {
    throw new ErreurImport("L'URL ne doit pas contenir d'identifiants.");
  }
  if (url.port && url.port !== '443') {
    throw new ErreurImport('Seul le port standard de HTTPS est accepte.');
  }
  const hote = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const nomLocal =
    hote === 'localhost' ||
    hote.endsWith('.localhost') ||
    hote.endsWith('.local') ||
    hote.endsWith('.internal') ||
    (!hote.includes('.') && isIP(hote) === 0);
  if (nomLocal || (isIP(hote) !== 0 && adresseInterdite(hote))) {
    throw new ErreurImport('Adresse interne refusee.');
  }
  for (const cle of [...url.searchParams.keys()]) {
    if (SUIVI.test(cle)) url.searchParams.delete(cle);
  }
  url.hash = '';
  return url;
}

/**
 * Vrai pour un SVG qu'on ne rasterise pas : il declare des entites (lecture
 * de fichiers locaux), contient un script, ou charge une ressource hors de
 * lui-meme (fichier local, ou adresse distante qui pisterait le serveur).
 * Les references internes (#id) et les donnees embarquees (data:) passent.
 */
export function svgDangereux(svg: string): boolean {
  return (
    /<!(ENTITY|DOCTYPE)/i.test(svg) ||
    /<script/i.test(svg) ||
    /@import/i.test(svg) ||
    /\bhref\s*=\s*["']\s*(?!#|data:)/i.test(svg) ||
    /url\(\s*["']?\s*(?!#|data:)/i.test(svg)
  );
}

/** La resolution DNS verifiee : chaque adresse obtenue doit etre publique.
 *  C'est elle que la connexion utilise : pas de seconde resolution qu'un
 *  serveur DNS malveillant pourrait faire diverger (« DNS rebinding »). */
const resolutionVerifiee: LookupFunction = (hote, options, rappel) => {
  dns.lookup(hote, { all: true, verbatim: true }, (err, adresses) => {
    if (err || adresses.length === 0) {
      rappel(err ?? new ErreurImport('Site introuvable.'), '', 0);
      return;
    }
    if (adresses.some((a) => adresseInterdite(a.address))) {
      rappel(new ErreurImport('Adresse interne refusee.'), '', 0);
      return;
    }
    if (options.all) {
      (rappel as unknown as (e: null, a: dns.LookupAddress[]) => void)(
        null,
        adresses,
      );
      return;
    }
    rappel(null, adresses[0].address, adresses[0].family);
  });
};

export type ImageTelechargee = { donnees: Buffer; type: string };

/**
 * Telecharge une image, redirections comprises (chacune revalidee). Rejette
 * avec une `ErreurImport` lisible.
 */
export async function telechargerImage(
  depart: URL,
  { octetsMax = OCTETS_MAX, delaiMs = DELAI_MS } = {},
): Promise<ImageTelechargee> {
  const fin = Date.now() + delaiMs;
  let url = depart;
  for (let saut = 0; saut <= REDIRECTIONS_MAX; saut++) {
    const reponse = await requete(url, octetsMax, fin - Date.now());
    if ('redirection' in reponse) {
      url = preparerUrl(new URL(reponse.redirection, url).toString());
      continue;
    }
    return reponse;
  }
  throw new ErreurImport('Trop de redirections.');
}

function requete(
  url: URL,
  octetsMax: number,
  delaiMs: number,
): Promise<ImageTelechargee | { redirection: string }> {
  return new Promise((resoudre, rejeter) => {
    if (delaiMs <= 0) {
      rejeter(new ErreurImport('Le site a mis trop de temps a repondre.'));
      return;
    }
    const req = https.get(
      url,
      {
        lookup: resolutionVerifiee,
        agent: false,
        headers: {
          // Rien qui identifie le site ni l'administrateur.
          'User-Agent': 'Mozilla/5.0 (compatible; ImageImport/1.0)',
          Accept: 'image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8',
          // Pas de compression : la taille comptee est la taille reelle,
          // aucune « bombe » a decompresser.
          'Accept-Encoding': 'identity',
        },
      },
      (res) => {
        const statut = res.statusCode ?? 0;
        if (statut >= 300 && statut < 400 && res.headers.location) {
          res.resume();
          resoudre({ redirection: res.headers.location });
          return;
        }
        if (statut !== 200) {
          res.resume();
          rejeter(new ErreurImport(`Le site a repondu ${statut}.`));
          return;
        }
        const type = (res.headers['content-type'] ?? '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        if (!type.startsWith('image/')) {
          res.resume();
          rejeter(new ErreurImport("L'adresse ne renvoie pas une image."));
          return;
        }
        const annonce = Number(res.headers['content-length'] ?? 0);
        if (annonce > octetsMax) {
          res.resume();
          rejeter(new ErreurImport('Image trop lourde.'));
          return;
        }
        const morceaux: Buffer[] = [];
        let total = 0;
        res.on('data', (m: Buffer) => {
          total += m.length;
          if (total > octetsMax) {
            req.destroy(new ErreurImport('Image trop lourde.'));
            return;
          }
          morceaux.push(m);
        });
        res.on('end', () =>
          resoudre({ donnees: Buffer.concat(morceaux), type }),
        );
        res.on('error', rejeter);
      },
    );
    const minuterie = setTimeout(
      () =>
        req.destroy(
          new ErreurImport('Le site a mis trop de temps a repondre.'),
        ),
      delaiMs,
    );
    req.on('close', () => clearTimeout(minuterie));
    req.on('error', (err) =>
      rejeter(
        err instanceof ErreurImport
          ? err
          : new ErreurImport(`Image inaccessible (${err.message}).`),
      ),
    );
  });
}
