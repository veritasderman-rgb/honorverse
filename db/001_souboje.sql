-- Souboj na dálku. Přístup má jen server; klíče hráčů jsou uložené jako otisk SHA-256.
CREATE TABLE IF NOT EXISTS souboje (
  id             text PRIMARY KEY CHECK (id ~ '^[a-z0-9]{10,16}$'),
  verze_pravidel text NOT NULL,
  nastaveni      jsonb NOT NULL,
  faze           text NOT NULL DEFAULT 'ceka' CHECK (faze IN ('ceka','rozestaveni','rozkazy','konec')),
  kolo           int  NOT NULL DEFAULT 0 CHECK (kolo >= 0),
  stav           jsonb NOT NULL,
  jmeno_a        text NOT NULL CHECK (char_length(jmeno_a) BETWEEN 2 AND 20),
  klic_a         bytea NOT NULL CHECK (octet_length(klic_a) = 32),
  jmeno_b        text CHECK (char_length(jmeno_b) BETWEEN 2 AND 20),
  klic_b         bytea CHECK (octet_length(klic_b) = 32),
  zmeskal_a      smallint NOT NULL DEFAULT 0,
  zmeskal_b      smallint NOT NULL DEFAULT 0,
  lhuta_s        int NOT NULL CHECK (lhuta_s IN (600, 86400, 259200)),
  termin         timestamptz,
  vitez          char(1) CHECK (vitez IN ('a','b','0')),
  odveta         text REFERENCES souboje(id) ON DELETE SET NULL,
  vytvoreno      timestamptz NOT NULL DEFAULT now(),
  upraveno       timestamptz NOT NULL DEFAULT now(),
  CHECK ((jmeno_b IS NULL) = (klic_b IS NULL))
);
CREATE INDEX IF NOT EXISTS souboje_upraveno ON souboje (upraveno);

-- Odevzdané rozkazy (kolo 0 = rozestavení). Soupeř je uvidí až po spočítání kola.
CREATE TABLE IF NOT EXISTS souboje_rozkazy (
  souboj  text NOT NULL REFERENCES souboje(id) ON DELETE CASCADE,
  kolo    int NOT NULL CHECK (kolo >= 0),
  strana  char(1) NOT NULL CHECK (strana IN ('a','b')),
  data    jsonb NOT NULL,
  stab    boolean NOT NULL DEFAULT false,
  prislo  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (souboj, kolo, strana)
);

-- Spočítaná kola: stav před kolem a rozkazy obou stran stačí k přehrání.
CREATE TABLE IF NOT EXISTS souboje_kola (
  souboj    text NOT NULL REFERENCES souboje(id) ON DELETE CASCADE,
  kolo      int NOT NULL CHECK (kolo >= 1),
  pred      jsonb NOT NULL,
  rozkazy   jsonb NOT NULL,
  otisk     text NOT NULL,
  spocitano timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (souboj, kolo)
);

-- Omezení počtu požadavků. kdo = osolený otisk adresy, ne adresa.
CREATE TABLE IF NOT EXISTS souboje_limity (
  kdo   text NOT NULL,
  okno  timestamptz NOT NULL,
  pocet int NOT NULL DEFAULT 1,
  PRIMARY KEY (kdo, okno)
);
