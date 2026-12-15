import type { Army, ClassId } from './classes'
import type { Faction, PlanetId } from './sector'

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

export const factionLore: Readonly<Record<Faction, { title: string; story: string; rule: string }>> = {
  imperium: {
    title: 'Der Eid der Fluttürme',
    story: 'Auf Asterion wird jedes neue Schiff mit einer Schale Meerwasser getauft. Die Angehörigen der Besatzung tragen die leere Schale nach Hause und bewahren sie bis zur Rückkehr auf.',
    rule: 'Du führst die Flotten von Asterion und Karth. Sichere den Boden einer Welt, bevor du über ihren Zehnt oder ihre Produktion verfügst.',
  },
  chaos: {
    title: 'Der gebrochene Ring',
    story: 'Die ersten Deserteure von Moros feilten einen Spalt in ihre Dienstsiegel. Heute tragen ganze Flotten den gebrochenen Ring. Ihre Kommandanten schwören, dass jedes Versprechen eine Kette sei.',
    rule: 'Moros baut aus einer eigenen Reserve Verteidiger auf. Die Flotte von Varkos nimmt über Nivis Kurs auf Asterion. Nur eine erfolgreiche Landung kann deine Hauptstadt zu Fall bringen.',
  },
  neutral: {
    title: 'Die schweigenden Welten',
    story: 'Die freien Häfen sandten einst auf jeder Route ein Lichtzeichen aus. Heute verdunkeln sie die Fenster, sobald ein fremdes Schiff aus dem Warp fällt.',
    rule: 'Neutrale Welten gehören keiner Armee. Eine Flotte im Orbit sichert die Passage. Für die Übernahme brauchst du mindestens einen Bodentrupp an Bord.',
  },
}

export const classLore: Readonly<Record<Army, Record<ClassId, string>>> = {
  imperium: {
    ship: 'Die Lotsen erkennen den Lichtfalken an den zwei blauen Feuern im Kielwasser. Oft ist er das letzte Schiff, das einen sterbenden Konvoi verlässt.',
    cruiser: 'In der Galerie der Aurelia hängt für jeden verlorenen Geleitzug ein stummer Gong. Nur bei der Rückkehr eines Vermissten darf er erklingen.',
    battleship: 'Die älteste Kapelle der Bastion war einst ihr Bug. Generationen von Werftarbeitern haben den Rumpf um sie herum verlängert.',
    troop: 'Ein Messingzeichen auf der Brust nennt den Heimathafen. Unter dem Zeichen tragen die Legionäre eine Handvoll Erde von ihrer ersten Landung.',
    elite: 'Die Goldene Wacht tritt bei Flut zur Vereidigung an. Das Salz frisst sich in den Goldsaum ihrer Mäntel und verrät die Jahre im Dienst.',
    walker: 'Ein Koloss trägt die Namen seiner früheren Piloten auf den Innenseiten der Luken. Auf Silex gibt es Maschinen, auf denen kein Platz mehr ist.',
  },
  chaos: {
    ship: 'Die gebogenen Flanken des Dorns werfen drei Schatten auf die Ringe Helions. Die Lotsen nennen diesen Anblick die letzte Warnung.',
    cruiser: 'Der Nachtwind sendet die letzten Funksprüche verschollener Frachter. In den Wachstuben kennen sie mittlerweile jedes Wort.',
    battleship: 'Die Schreiber von Varkos führen den Abgrund als versunkene Stadt. Bis heute kommen aus seinem Bauch versiegelte Steuerlisten.',
    troop: 'Der Aschenbund brennt die alten Regimentsfarben von den Platten. Durch die Gitter der Masken glühen die Kohlen der verlassenen Schmieden.',
    elite: 'Die Blutgarde bewacht die Treppen unter Moros. Jede neue Schicht beginnt damit, die Namen der vorigen aus dem Stein zu kratzen.',
    walker: 'Die Schritte des Malmers erschüttern die Fundamente der Festungen. Man sagt, dass sie auch nach dem Stillstand im Gestein weiterhallen.',
  },
}
