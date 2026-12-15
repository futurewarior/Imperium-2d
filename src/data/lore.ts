import { byArmy, packs } from './addons/registry'
import type { PlanetId } from './sector'

export const sectorLore = 'Als die letzte Archivbarke aus Vespera eintraf, war ihre Besatzung zu Salz erstarrt. '
  + 'Im Logbuch stand für jede der acht Welten derselbe Satz. „Wir halten noch.“ Seither schweigt Varkos. '
  + 'Nur Asterion zählt weiter die Tage und die Schiffe, die von den dreizehn Routen heimkehren.'

export const planetLore: Readonly<Record<PlanetId, string>> = {
  asterion: 'In den Fluttürmen führen die Schreiber zwei Bücher. Das eine nennt die Steuern der Lebenden. Im anderen steht, wie viele Steine sich aus ihren versunkenen Häusern bergen lassen.',
  helion: 'Die Lotsen ziehen eine Kette aus Signalfeuern durch die Ringe. Wer den Zoll zahlt, passiert die Engstelle. Wer für die Ringwache fährt, bekommt die wenigen freien Docks.',
  varkos: 'Die erste Glocke der schwarzen Zitadelle ruft die Schmelzer. Die zweite ruft die Flotte. Als die dritte zum letzten Mal schlug, verstummten die Archive einer ganzen Hemisphäre.',
  nivis: 'Die Relais im Eis senden Befehle in den Stimmen längst begrabener Offiziere. Manche nennen die Kennung eines Kreuzers, der erst morgen vom Stapel läuft.',
  karth: 'Über den Kupferwüsten hängt ein zweiter Horizont aus Gerüsten. In den Glutdocks tragen die Schichten die Namen der Schiffe, die sie nie zurückkehren sahen.',
  lyra: 'Die Ausbilder löschen jede Nacht die Markierungen im Wald. Wer den Weg zum Sammelplatz findet, zeichnet ihn bei Tagesanbruch für die nächste Gruppe neu.',
  silex: 'Die Bergekolonnen folgen dem Gesang des Sandes. Wo er tief klingt, liegen Rümpfe. Wo er stockt, wartet unter der Düne ein Läufer auf neue Beine.',
  moros: 'Im Auge des Sturms stehen die Hellinge still. Tief darunter zählt die Festung jeden Schritt auf ihren Treppen. Auch wenn der Himmel fällt, gehorcht der Boden noch dem alten Eid.',
}

export const factionLore = {
  ...byArmy(id => packs[id].codex),
  neutral: {
    title: 'Die schweigenden Welten',
    story: 'Die freien Häfen sandten einst auf jeder Route ein Lichtzeichen aus. Heute verdunkeln sie die Fenster, sobald ein fremdes Schiff aus dem Warp fällt.',
    rule: 'Neutrale Welten gehören keiner Armee. Eine Flotte im Orbit sichert die Passage. Für die Übernahme brauchst du mindestens einen Bodentrupp an Bord.',
  },
}

export const classLore = byArmy(id => packs[id].stories)
