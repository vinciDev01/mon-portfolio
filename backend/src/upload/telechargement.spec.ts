import {
  adresseInterdite,
  preparerUrl,
  svgDangereux,
  telechargerImage,
} from './telechargement';

describe('les adresses que le serveur refuse de joindre', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.10',
    '169.254.169.254', // metadonnees des hebergeurs cloud
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '::1',
    '::',
    'fe80::1',
    'fc00::1',
    'fd12:3456::1',
    '::ffff:127.0.0.1',
    '::ffff:10.0.0.1',
    '64:ff9b::a00:1',
  ])('refuse %s', (ip) => {
    expect(adresseInterdite(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '198.35.26.112', '2620:0:862:ed1a::1'])(
    'accepte l adresse publique %s',
    (ip) => {
      expect(adresseInterdite(ip)).toBe(false);
    },
  );

  it('refuse ce qui n est pas une adresse IP', () => {
    expect(adresseInterdite('localhost')).toBe(true);
  });
});

describe('l URL collee', () => {
  it('exige https, sans identifiants, sur le port standard', () => {
    expect(() => preparerUrl('http://exemple.org/a.png')).toThrow(/https/);
    expect(() => preparerUrl('ftp://exemple.org/a.png')).toThrow(/https/);
    expect(() => preparerUrl('https://moi:secret@exemple.org/a.png')).toThrow(
      /identifiants/,
    );
    expect(() => preparerUrl('https://exemple.org:8443/a.png')).toThrow(/port/);
    expect(() => preparerUrl('pas une url')).toThrow(/invalide/);
    expect(() =>
      preparerUrl(`https://exemple.org/${'a'.repeat(2100)}`),
    ).toThrow(/longue/);
  });

  it('refuse une adresse IP interne ecrite en dur', () => {
    expect(() => preparerUrl('https://127.0.0.1/a.png')).toThrow(/interne/);
    expect(() => preparerUrl('https://[::1]/a.png')).toThrow(/interne/);
    expect(() => preparerUrl('https://localhost/a.png')).toThrow(/interne/);
  });

  it('retire les parametres de suivi et le fragment, garde le reste', () => {
    const u = preparerUrl(
      'https://upload.wikimedia.org/a.png?utm_source=fr.wikipedia.org&utm_campaign=x&fbclid=1&gclid=2&w=640#haut',
    );
    expect(u.toString()).toBe('https://upload.wikimedia.org/a.png?w=640');
  });
});

describe('un SVG', () => {
  it('est refuse s il declare des entites ou charge une ressource externe', () => {
    expect(
      svgDangereux(
        '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg/>',
      ),
    ).toBe(true);
    expect(
      svgDangereux('<svg><image href="https://traceur.example/p.png"/></svg>'),
    ).toBe(true);
    expect(
      svgDangereux('<svg><image xlink:href="file:///etc/passwd"/></svg>'),
    ).toBe(true);
    expect(
      svgDangereux(
        '<svg><style>@import url(https://x.example/a.css)</style></svg>',
      ),
    ).toBe(true);
    expect(svgDangereux('<svg><script>alert(1)</script></svg>')).toBe(true);
  });

  it('passe s il ne reference que lui-meme', () => {
    expect(
      svgDangereux(
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs><path id="a"/></defs><use xlink:href="#a"/><image href="data:image/png;base64,AAAA"/></svg>',
      ),
    ).toBe(false);
  });
});

describe('le telechargement', () => {
  it('refuse un nom qui pointe vers une adresse interne, avant toute connexion', async () => {
    // localhost resout vers 127.0.0.1 : la verification a lieu au moment de
    // la connexion, sur l adresse reellement jointe.
    await expect(
      telechargerImage(new URL('https://localhost.localdomain/a.png')),
    ).rejects.toThrow(/interne|introuvable/);
  });
});
