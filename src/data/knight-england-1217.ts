import { resolveModelUrl } from '@/data/modelUrl';
import { IconName } from '@/types/icon';
import type { Warrior } from '@/types/warrior';

export const KNIGHT_ENGLAND_1217: Warrior = {
  id: 'knight-england-1217',
  name: 'Knight',
  subtitle: 'England · c. 1217',
  era: {
    label: 'High Middle Ages · c. 1217',
    start: 1200,
    end: 1235,
  },
  region: 'England',
  armsOf: {
    person: 'William Marshal, Earl of Pembroke',
    shortName: 'William Marshal',
    lived: 'c. 1147–1219',
    blazon: 'Per pale Or and Vert, a lion rampant Gules',
    sourceIds: ['src-matthew-paris', 'src-marshal-biography', 'src-temple-effigy'],
  },
  laterTerms: [
    {
      term: 'plate',
      note: 'Plate armour came after this knight’s time (c. 1217).',
    },
    {
      term: 'visor',
      note: 'Hinged visors appeared on helmets over a century later (14th c.).',
    },
    {
      term: 'breastplate',
      note: 'Solid steel breastplates developed in the 14th century, well after c. 1217.',
    },
    {
      term: 'gauntlet',
      note: 'Articulated plate gauntlets came later; knights of c. 1217 wore mail mittens.',
    },
    {
      term: 'greave',
      note: 'Plate greaves appeared later in the 13th and 14th centuries; this knight wears mail chausses.',
    },
  ],
  summary:
    'The kit is reconstructed as typical for an English knight of about 1217, the year William Marshal led the royal army at the Battle of Lincoln. The arms are his, as recorded by Matthew Paris.',
  model: {
    url: resolveModelUrl('great_helm.glb'),
    sizeBytes: 2_186_764,
    posterUrl: '/models/knight-poster.svg',
  },
  zones: [
    { id: 'head', label: 'Head', icon: IconName.Head, order: 0 },
    { id: 'torso', label: 'Torso', icon: IconName.Torso, order: 1 },
    { id: 'legs', label: 'Legs', icon: IconName.Legs, order: 2 },
    { id: 'held', label: 'Held & worn', icon: IconName.Held, order: 3 },
  ],
  layers: [
    { id: 'outer', label: 'Outer', depth: 0 },
    { id: 'middle', label: 'Middle', depth: 1 },
    { id: 'inner', label: 'Inner', depth: 2 },
  ],
  pieces: [
    {
      id: 'eq_great_helm',
      name: 'Great helm',
      altNames: ['heaume'],
      searchTerms: ['helmet', 'pot helm', 'flat-topped helm'],
      zoneIds: ['head'],
      layerId: 'outer',
      meshNames: ['eq_great_helm'],
      model: {
        url: resolveModelUrl('great_helm.glb'),
        sizeBytes: 2_186_764,
      },
      poses: {
        exploded: { position: [0.55, 0.35, 0.15] },
        inspect: { position: [0.6, 0.05, 0.3] },
      },
      summary:
        'A fully enclosed iron helmet worn over the mail coif. It was the best head protection a knight of William Marshal’s day had, and it cut him off from what was happening around him.',
      sections: {
        purpose: [
          {
            text: 'Gave the face and skull plate protection over the mail coif against cuts, thrusts and lance strikes.',
            status: 'attested',
            sourceIds: ['src-matthew-paris', 'src-dargen-helm'],
          },
          {
            text: 'The eye slits stayed a weak point: at Lincoln in 1217 the Count of Perche was killed by a thrust through his helm’s sight.',
            status: 'attested',
            sourceIds: ['src-matthew-paris', 'src-marshal-biography'],
          },
          {
            text: 'Probably put on only just before fighting, because it narrowed vision and made breathing and hearing harder.',
            status: 'reconstructed',
            basis: 'Based on later accounts and modern reconstructions.',
          },
        ],
        construction: [
          {
            text: 'Riveted iron plates form a flat-topped cylinder with eye slits and breathing holes.',
            status: 'attested',
            sourceIds: ['src-dargen-helm', 'src-blair'],
          },
          {
            text: 'Worn over a padded arming cap and the coif; original linings rarely survive.',
            status: 'reconstructed',
            basis: 'Inferred from later surviving helms.',
          },
        ],
        relationships: [
          {
            text: 'Sat directly over the mail coif and padded arming cap, resting its weight on the crown of the head.',
            status: 'reconstructed',
            basis: 'Based on surviving 13th-century proportions and modern testing.',
          },
        ],
      },
      materials: ['Iron plate', 'Iron rivets', 'Brass reinforcement', 'Padded lining'],
      tradeoffs: [
        {
          axis: 'protection',
          value: 5,
          label: 'Very high',
          claim: {
            text: 'Enclosed iron plates deflected cuts and many lance blows.',
            status: 'reconstructed',
            basis: 'Estimated from plate thickness and geometry.',
          },
        },
        {
          axis: 'weight',
          value: 4,
          label: 'Heavy',
          claim: {
            text: 'Approximately 2–2.5 kg carried high on the head and neck.',
            status: 'reconstructed',
            basis: 'Based on surviving 13th-century helms.',
          },
        },
        {
          axis: 'visibility',
          value: 1,
          label: 'Very limited',
          claim: {
            text: 'Narrow eye slits restricted peripheral and downward sight.',
            status: 'reconstructed',
            basis: 'Observed in surviving examples and replicas.',
          },
        },
        {
          axis: 'ventilation',
          value: 1,
          label: 'Poor',
          claim: {
            text: 'Small breathing holes trapped heat and moisture during heavy exertion.',
            status: 'reconstructed',
            basis: 'Observed in modern wear tests.',
          },
        },
      ],
    },
    {
      id: 'eq_mail_coif',
      name: 'Mail coif',
      altNames: ['coif'],
      searchTerms: ['chainmail', 'maille', 'hood'],
      zoneIds: ['head'],
      layerId: 'middle',
      meshNames: ['eq_mail_coif'],
      model: {
        url: resolveModelUrl('mail_coif.glb'),
        sizeBytes: 3_758_584,
      },
      poses: {
        exploded: { position: [0.38, 0.25, 0.1] },
      },
      summary:
        'A close-fitting hood of riveted iron rings protecting the scalp, neck, and throat beneath the great helm.',
      sections: {
        purpose: [
          {
            text: 'Defended the head and throat against slashing cuts and remained worn even when the heavy helm was removed.',
            status: 'attested',
            sourceIds: ['src-matthew-paris', 'src-temple-effigy'],
          },
        ],
        construction: [
          {
            text: 'Interlinked iron rings shaped to the skull with a ventail flap laced across the chin.',
            status: 'attested',
            sourceIds: ['src-temple-effigy', 'src-blair'],
          },
        ],
        relationships: [
          {
            text: 'Worn over the padded arming cap and underneath the great helm.',
            status: 'attested',
            sourceIds: ['src-blair'],
          },
        ],
      },
      materials: ['Riveted iron rings', 'Leather lace'],
      tradeoffs: [
        {
          axis: 'protection',
          value: 4,
          label: 'High',
          claim: {
            text: 'Resisted cuts effectively while remaining flexible at the neck.',
            status: 'reconstructed',
            basis: 'Based on mail construction studies.',
          },
        },
        {
          axis: 'mobility',
          value: 4,
          label: 'Good',
          claim: {
            text: 'Moved freely with the neck and shoulders.',
            status: 'reconstructed',
            basis: 'Based on replica wear testing.',
          },
        },
      ],
    },
    {
      id: 'eq_arming_cap',
      name: 'Arming cap',
      altNames: ['padded coif'],
      searchTerms: ['cap', 'lining', 'padding', 'head padding'],
      zoneIds: ['head'],
      layerId: 'inner',
      meshNames: ['eq_arming_cap'],
      model: {
        url: resolveModelUrl('arming_cap.glb'),
        sizeBytes: 2_566_996,
      },
      poses: {
        exploded: { position: [0.22, 0.15, 0.05] },
      },
      summary:
        'A quilted linen cap tied beneath the chin that cushioned the skull from mail rings and stabilized the helm.',
      sections: {
        purpose: [
          {
            text: 'Cushioned blunt impacts and prevented the iron rings of the coif from chafing or bruising the skull.',
            status: 'reconstructed',
            basis: 'Inferred from contemporary art and practical necessity under mail.',
          },
        ],
        construction: [
          {
            text: 'Layered linen stuffed with wool or tow and tied with linen tapes under the chin.',
            status: 'reconstructed',
            basis: 'No 13th-century examples survive intact; based on art and later textiles.',
          },
        ],
        relationships: [
          {
            text: 'Innermost head layer worn directly under the mail coif and great helm.',
            status: 'reconstructed',
            basis: 'Based on manuscript depictions of knights arming.',
          },
        ],
      },
      materials: ['Linen', 'Wool wadding'],
      tradeoffs: [
        {
          axis: 'heat',
          value: 4,
          label: 'Warm',
          claim: {
            text: 'Thick quilted padding retained heat rapidly under metal.',
            status: 'reconstructed',
            basis: 'Observed in replica wear tests.',
          },
        },
        {
          axis: 'cost',
          value: 1,
          label: 'Very low',
          claim: {
            text: 'Simple linen garment compared to iron armour.',
            status: 'reconstructed',
            basis: 'Relative textile vs iron costs.',
          },
        },
      ],
    },
    {
      id: 'eq_surcoat',
      name: 'Surcoat',
      altNames: ['cyclas', 'coat armour'],
      searchTerms: ['heraldry', 'tabard', 'tunic', 'coat of arms'],
      zoneIds: ['torso'],
      layerId: 'outer',
      meshNames: ['eq_surcoat'],
      model: {
        url: resolveModelUrl('surcoat.glb'),
        sizeBytes: 2_942_764,
      },
      poses: {
        exploded: { position: [0.75, -0.05, 0.18] },
      },
      summary:
        'A sleeveless cloth over-garment worn over the hauberk. It showed the knight’s coat of arms so others could recognise him.',
      sections: {
        purpose: [
          {
            text: 'Surcoats showing heraldic arms appear on seals, on effigies and in Matthew Paris’s chronicle.',
            status: 'attested',
            sourceIds: ['src-matthew-paris', 'src-temple-effigy'],
          },
          {
            text: 'May also have kept the sun off the mail.',
            status: 'reconstructed',
            basis: 'Often suggested, but not stated in 13th-century sources.',
          },
        ],
        construction: [
          {
            text: 'Sleeveless knee-length gown split front and back for riding, displaying per pale Or and Vert with a red lion rampant.',
            status: 'attested',
            sourceIds: ['src-matthew-paris', 'src-temple-effigy'],
          },
        ],
        relationships: [
          {
            text: 'Worn directly over the mail hauberk and belted at the waist.',
            status: 'attested',
            sourceIds: ['src-temple-effigy'],
          },
        ],
      },
      materials: ['Wool or linen', 'Dyed / appliquéd arms'],
      tradeoffs: [
        {
          axis: 'protection',
          value: 1,
          label: 'Minimal',
          claim: {
            text: 'Cloth offered negligible defence against weapons.',
            status: 'reconstructed',
            basis: 'Material property of woven wool/linen.',
          },
        },
        {
          axis: 'weight',
          value: 1,
          label: 'Light',
          claim: {
            text: 'Added little weight over the mail hauberk.',
            status: 'reconstructed',
            basis: 'Material estimate.',
          },
        },
        {
          axis: 'visibility',
          value: 5,
          label: 'Identification',
          claim: {
            text: 'Bright heraldic colours identified the wearer on a crowded battlefield.',
            status: 'attested',
            sourceIds: ['src-matthew-paris'],
          },
        },
      ],
    },
    {
      id: 'eq_mail_hauberk',
      name: 'Mail hauberk',
      altNames: ['hauberk'],
      searchTerms: ['chainmail', 'maille', 'byrnie', 'mail shirt'],
      zoneIds: ['torso'],
      layerId: 'middle',
      meshNames: ['eq_mail_hauberk'],
      model: {
        url: resolveModelUrl('mail_hauberk.glb'),
        sizeBytes: 4_434_264,
      },
      poses: {
        exploded: { position: [0.5, -0.05, 0.12] },
      },
      summary:
        'A knee-length shirt of tens of thousands of riveted iron rings forming the knight’s primary body defence.',
      sections: {
        purpose: [
          {
            text: 'Protected the torso, shoulders, arms, and upper thighs from slashing blades and many arrows.',
            status: 'attested',
            sourceIds: ['src-assize-of-arms', 'src-temple-effigy', 'src-blair'],
          },
        ],
        construction: [
          {
            text: 'Constructed from interlinked iron rings, commonly alternating riveted and solid rings, with integral mail mittens.',
            status: 'attested',
            sourceIds: ['src-blair', 'src-temple-effigy'],
          },
        ],
        relationships: [
          {
            text: 'Worn over the padded gambeson and beneath the heraldic surcoat.',
            status: 'attested',
            sourceIds: ['src-assize-of-arms', 'src-temple-effigy'],
          },
        ],
      },
      materials: ['Riveted iron rings', 'Leather ties'],
      tradeoffs: [
        {
          axis: 'protection',
          value: 4,
          label: 'High',
          claim: {
            text: 'Stopped cutting edges cleanly while relying on the gambeson beneath to absorb shock.',
            status: 'reconstructed',
            basis: 'Based on historical accounts and modern testing.',
          },
        },
        {
          axis: 'weight',
          value: 4,
          label: 'Heavy',
          claim: {
            text: 'Weighed roughly 10–12 kg, partially transferred to the hips by the belt.',
            status: 'reconstructed',
            basis: 'Based on surviving mail shirts and reproductions.',
          },
        },
        {
          axis: 'mobility',
          value: 4,
          label: 'Good',
          claim: {
            text: 'Flexible mesh allowed full arm and torso movement.',
            status: 'reconstructed',
            basis: 'Observed in replica wear tests.',
          },
        },
      ],
    },
    {
      id: 'eq_gambeson',
      name: 'Gambeson',
      altNames: ['aketon', 'wambais'],
      searchTerms: ['padded coat', 'padding', 'quilted tunic', 'arming doublet'],
      zoneIds: ['torso'],
      layerId: 'inner',
      meshNames: ['eq_gambeson'],
      model: {
        url: resolveModelUrl('gambeson.glb'),
        sizeBytes: 3_749_172,
      },
      poses: {
        exploded: { position: [0.25, -0.05, 0.06] },
      },
      summary:
        'A quilted, padded coat worn beneath the mail. The mail stopped the blade’s edge. The padding absorbed the force of the blow.',
      sections: {
        purpose: [
          {
            text: 'Padded garments worn under mail are named in period sources, such as the “wambais” of the English Assize of Arms.',
            status: 'attested',
            sourceIds: ['src-assize-of-arms'],
          },
          {
            text: 'Spread the force of blunt impacts that mail rings alone would pass straight to the body.',
            status: 'reconstructed',
            basis: 'Based on modern impact testing.',
          },
        ],
        construction: [
          {
            text: 'Layers of linen quilted in vertical channels, possibly stuffed with wool or cotton.',
            status: 'reconstructed',
            basis: 'Few 13th-century examples survive; based on art and later garments.',
          },
        ],
        relationships: [
          {
            text: 'Innermost torso layer worn beneath the mail hauberk and surcoat.',
            status: 'attested',
            sourceIds: ['src-assize-of-arms'],
          },
        ],
      },
      materials: ['Linen', 'Wool / cotton wadding'],
      tradeoffs: [
        {
          axis: 'protection',
          value: 3,
          label: 'Moderate',
          claim: {
            text: 'Essential shock absorption under flexible mail.',
            status: 'reconstructed',
            basis: 'Based on modern impact testing.',
          },
        },
        {
          axis: 'heat',
          value: 5,
          label: 'Very hot',
          claim: {
            text: 'Insulated padding caused rapid overheating in prolonged combat.',
            status: 'reconstructed',
            basis: 'Observed in modern wear tests.',
          },
        },
        {
          axis: 'mobility',
          value: 4,
          label: 'Good',
          claim: {
            text: 'Tailored sleeves and split skirt kept riding and fighting agile.',
            status: 'reconstructed',
            basis: 'Based on garment reconstructions.',
          },
        },
        {
          axis: 'cost',
          value: 2,
          label: 'Low',
          claim: {
            text: 'Much less costly than riveted iron mail.',
            status: 'reconstructed',
            basis: 'Comparative period inventory values.',
          },
        },
      ],
    },
    {
      id: 'eq_mail_chausses',
      name: 'Mail chausses',
      altNames: ['chausses'],
      searchTerms: ['chainmail', 'maille', 'leg armour', 'mail leggings'],
      zoneIds: ['legs'],
      layerId: 'middle',
      meshNames: ['eq_mail_chausses'],
      model: {
        url: resolveModelUrl('mail_chausses.glb'),
        sizeBytes: 4_009_084,
      },
      poses: {
        exploded: { position: [-0.32, -0.35, 0.08] },
      },
      summary:
        'Tailored leggings of riveted mail laced behind the calf and strapped below the knee to guard the legs from mounted or foot strikes.',
      sections: {
        purpose: [
          {
            text: 'Protected the shins, knees, and feet, which were especially exposed when fighting on horseback.',
            status: 'attested',
            sourceIds: ['src-temple-effigy', 'src-blair'],
          },
        ],
        construction: [
          {
            text: 'Mail stockings tied to a waist belt and secured with leather garters below the knee.',
            status: 'attested',
            sourceIds: ['src-temple-effigy'],
          },
        ],
        relationships: [
          {
            text: 'Worn over woollen hose and padded leg liners.',
            status: 'reconstructed',
            basis: 'Inferred from comfort and abrasion requirements.',
          },
        ],
      },
      materials: ['Riveted iron rings', 'Leather garters'],
      tradeoffs: [
        {
          axis: 'protection',
          value: 4,
          label: 'High',
          claim: {
            text: 'Guarded lower legs against cuts in the melee.',
            status: 'reconstructed',
            basis: 'Based on mail protection studies.',
          },
        },
        {
          axis: 'weight',
          value: 3,
          label: 'Moderate',
          claim: {
            text: 'Weight on the lower legs increased fatigue on foot.',
            status: 'reconstructed',
            basis: 'Observed in replica wear tests.',
          },
        },
      ],
    },
    {
      id: 'eq_hose_padding',
      name: 'Hose & padding',
      altNames: ['chausses de laine', 'cuisse padding'],
      searchTerms: ['hose', 'padding', 'leggings', 'socks', 'shoes'],
      zoneIds: ['legs'],
      layerId: 'inner',
      meshNames: ['eq_hose_padding'],
      model: {
        url: resolveModelUrl('hose_padding.glb'),
        sizeBytes: 3_670_672,
      },
      poses: {
        exploded: { position: [0, -0.25, 0] },
      },
      summary:
        'Fitted woollen hose and light quilted leg padding worn beneath the mail chausses along with leather turnshoes.',
      sections: {
        purpose: [
          {
            text: 'Prevented the iron rings of the chausses from rubbing skin and added shock absorption.',
            status: 'reconstructed',
            basis: 'Inferred from surviving clothing customs and practical wear.',
          },
        ],
        construction: [
          {
            text: 'Bias-cut wool hose tied to the braies belt, paired with soft leather shoes.',
            status: 'reconstructed',
            basis: 'Based on 13th-century manuscript depictions and archaeological finds.',
          },
        ],
        relationships: [
          {
            text: 'Innermost leg layer underneath the mail chausses.',
            status: 'reconstructed',
            basis: 'Standard medieval layering.',
          },
        ],
      },
      materials: ['Wool cloth', 'Linen', 'Leather'],
      tradeoffs: [
        {
          axis: 'mobility',
          value: 5,
          label: 'Excellent',
          claim: {
            text: 'Bias-cut wool stretched comfortably at the knee.',
            status: 'reconstructed',
            basis: 'Observed in historical tailoring reconstructions.',
          },
        },
      ],
    },
    {
      id: 'eq_shield',
      name: 'Shield',
      altNames: ['heater shield', 'ecu'],
      searchTerms: ['heraldry', 'coat of arms', 'buckler'],
      zoneIds: ['held'],
      layerId: 'outer',
      meshNames: ['eq_shield'],
      model: {
        url: resolveModelUrl('shield.glb'),
        sizeBytes: 2_030_996,
      },
      poses: {
        exploded: { position: [-0.62, -0.05, 0.12] },
      },
      summary:
        'A curved wooden shield faced with gesso and painted with the Marshal arms, strapped to the left forearm and slung from the neck.',
      sections: {
        purpose: [
          {
            text: 'Absorbed heavy lance, sword, and arrow impacts while displaying the knight’s heraldry.',
            status: 'attested',
            sourceIds: ['src-matthew-paris', 'src-temple-effigy'],
          },
        ],
        construction: [
          {
            text: 'Planked wood covered in linen or rawhide, painted over gesso, with leather enarmes and a guige neck strap.',
            status: 'attested',
            sourceIds: ['src-blair'],
          },
        ],
        relationships: [
          {
            text: 'Carried on the left arm as the outermost active defence.',
            status: 'attested',
            sourceIds: ['src-temple-effigy'],
          },
        ],
      },
      materials: ['Lime or poplar wood', 'Rawhide / linen', 'Gesso & pigment', 'Leather straps'],
      tradeoffs: [
        {
          axis: 'protection',
          value: 5,
          label: 'Very high',
          claim: {
            text: 'Stopped direct blows that mail alone could not absorb.',
            status: 'reconstructed',
            basis: 'Based on period combat accounts and reconstructions.',
          },
        },
        {
          axis: 'weight',
          value: 3,
          label: 'Moderate',
          claim: {
            text: 'Guige strap shared the weight across the shoulder.',
            status: 'attested',
            sourceIds: ['src-temple-effigy'],
          },
        },
      ],
    },
    {
      id: 'eq_sword_belt',
      name: 'Sword & belt',
      altNames: ['arming sword', 'knightly sword'],
      searchTerms: ['blade', 'weapon', 'scabbard', 'belt', 'spatha'],
      zoneIds: ['held'],
      layerId: 'outer',
      meshNames: ['eq_sword_belt'],
      model: {
        url: resolveModelUrl('sword_belt.glb'),
        sizeBytes: 2_762_912,
      },
      poses: {
        exploded: { position: [-0.45, -0.25, -0.1] },
      },
      summary:
        'A single-handed, double-edged cutting sword worn in a wood-cored scabbard suspended from a broad leather sword belt.',
      sections: {
        purpose: [
          {
            text: 'Primary close-quarters sidearm once the lance was broken or in dismounted fighting.',
            status: 'attested',
            sourceIds: ['src-marshal-biography', 'src-temple-effigy'],
          },
        ],
        construction: [
          {
            text: 'Broad steel blade with a wide fuller, straight crossguard, leather-wrapped grip, and wheel or Brazil-nut pommel.',
            status: 'attested',
            sourceIds: ['src-temple-effigy', 'src-blair'],
          },
        ],
        relationships: [
          {
            text: 'Belted over the surcoat, helping distribute the weight of the mail hauberk onto the hips.',
            status: 'attested',
            sourceIds: ['src-temple-effigy'],
          },
        ],
      },
      materials: ['Forged steel', 'Leather', 'Wood-cored scabbard', 'Brass fittings'],
      tradeoffs: [
        {
          axis: 'weight',
          value: 2,
          label: 'Light',
          claim: {
            text: 'Typically around 1.1–1.3 kg and balanced near the guard for agile cuts.',
            status: 'attested',
            sourceIds: ['src-blair'],
          },
        },
        {
          axis: 'cost',
          value: 4,
          label: 'Expensive',
          claim: {
            text: 'Pattern-welded or high-carbon steel blades required specialist smithing.',
            status: 'reconstructed',
            basis: 'Based on period arms inventories.',
          },
        },
      ],
    },
  ],
  sources: [
    {
      id: 'src-matthew-paris',
      kind: 'manuscript',
      title: 'Matthew Paris, Chronica Majora',
      date: 'c. 1240–53',
      holder: 'Parker Library, Corpus Christi College, Cambridge, MS 16',
      citation: 'Matthew Paris, Chronica Majora, c. 1240–53, Cambridge, Corpus Christi College MS 16.',
    },
    {
      id: 'src-dargen-helm',
      kind: 'artifact',
      title: 'Great helm from Dargen',
      date: '13th c.',
      holder: 'Deutsches Historisches Museum, Berlin',
      citation: 'Great helm from Dargen, Pomerania, 13th century, Deutsches Historisches Museum, Berlin.',
    },
    {
      id: 'src-temple-effigy',
      kind: 'effigy',
      title: 'Effigy attributed to William Marshal',
      date: 'c. 1230s',
      holder: 'Temple Church, London (damaged 1941)',
      citation: 'Stone effigy attributed to William Marshal, c. 1230s, Temple Church, London.',
    },
    {
      id: 'src-blair',
      kind: 'scholarship',
      title: 'Blair, C. European Armour c.1066–c.1700',
      date: '1958',
      holder: 'Batsford, London',
      citation: 'Claude Blair, European Armour circa 1066 to circa 1700 (London: Batsford, 1958).',
    },
    {
      id: 'src-assize-of-arms',
      kind: 'text',
      title: 'Assize of Arms',
      date: '1181',
      holder: 'English royal ordinance',
      citation: 'Assize of Arms of Henry II, 1181.',
    },
    {
      id: 'src-marshal-biography',
      kind: 'text',
      title: 'L’Histoire de Guillaume le Maréchal',
      date: 'c. 1226',
      holder: 'Verse biography of William Marshal',
      citation: 'L’Histoire de Guillaume le Maréchal, composed c. 1226.',
    },
  ],
};
