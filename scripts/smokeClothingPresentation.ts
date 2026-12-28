/**
 * Clothing presentation: exposure attenuation + sheer/cling + bias.
 *
 * Usage: npx tsx scripts/smokeClothingPresentation.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { createItemFromTemplate } from '../src/utils/items/createItemFromTemplate.ts';
import type { Item } from '../src/types/items.ts';
import {
  clothingPresentationBreakdown,
  presentationHeatMult,
} from '../src/utils/lewd/clothingPresentation.ts';

function cloneKit(unitId: string): Record<string, Item> {
  const kit = getCombatCastInventory(unitId);
  if (!kit) throw new Error(`No kit for ${unitId}`);
  return structuredClone(kit.items) as Record<string, Item>;
}

function soakSoftLayers(items: Record<string, Item>, wet01: number): void {
  for (const it of Object.values(items)) {
    if (!it.equippedSlot) continue;
    if (it.material !== 'cloth' && it.material !== 'leather') continue;
    if (
      it.equippedSlot === 'shirt' ||
      it.equippedSlot === 'undershirt' ||
      it.equippedSlot === 'leg' ||
      it.equippedSlot === 'underwear'
    ) {
      it.lewdStats = {
        ...it.lewdStats,
        bonus: { ...it.lewdStats.bonus },
        envWet01: wet01,
      };
    }
  }
}

function main(): void {
  console.log('=== Clothing presentation smoke ===\n');

  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const florina = getDetailedCharacter('unit_florina')!;
  const sain = getDetailedCharacter('unit_sain')!;
  const serra = getDetailedCharacter('unit_serra')!;

  const aDry = cloneKit('unit_amberyl');
  const aWet = cloneKit('unit_amberyl');
  soakSoftLayers(aWet, 1);

  const dry = clothingPresentationBreakdown(amberyl, aDry);
  const wet = clothingPresentationBreakdown(amberyl, aWet);

  console.log('Amberyl (♀) dry vs river-soaked soft layers:');
  console.log(
    `  dry  allure=${dry.effectiveAllure.toFixed(2)} charisma=${dry.effectiveCharisma.toFixed(2)} opaque=${dry.outfitOpaque01.toFixed(2)} pierce=${dry.formPierce01.toFixed(2)}`
  );
  console.log(
    `  wet  allure=${wet.effectiveAllure.toFixed(2)} charisma=${wet.effectiveCharisma.toFixed(2)} opaque=${wet.outfitOpaque01.toFixed(2)} pierce=${wet.formPierce01.toFixed(2)}`
  );
  console.log(
    `  Δallure=${(wet.effectiveAllure - dry.effectiveAllure).toFixed(2)} Δcharisma=${(wet.effectiveCharisma - dry.effectiveCharisma).toFixed(2)}`
  );
  console.log(
    `  heat× dry ${presentationHeatMult(dry.effectiveAllure).toFixed(3)} → wet ${presentationHeatMult(wet.effectiveAllure).toFixed(3)}`
  );

  const nude = clothingPresentationBreakdown(amberyl, {});
  console.log(
    `\nAmberyl nude baseline: allure=${nude.effectiveAllure.toFixed(2)} (base ${nude.baseAllure})`
  );

  const fKit = cloneKit('unit_florina');
  const f = clothingPresentationBreakdown(florina, fKit);
  console.log(
    `\nFlorina military short tunic kit: allure=${f.effectiveAllure.toFixed(2)} charisma=${f.effectiveCharisma.toFixed(2)}`
  );
  const milLine = f.garments.find((g) => g.templateId === 'ilian-wool-tunic-short');
  console.log(
    `  shirt bias=${milLine?.bias} skimpy=${milLine?.skimpyImpulse.toFixed(2)} spiceA=${milLine?.spiceAllure.toFixed(2)} spiceC=${milLine?.spiceCharisma.toFixed(2)}`
  );

  // Short military vs long modest robe (coverage + bias contrast).
  const longOnly: Record<string, Item> = {};
  const robeLong = createItemFromTemplate('black-fang-robe', {
    id: 'tmp_robe',
    equippedSlot: 'shirt',
  });
  longOnly[robeLong.id] = robeLong;
  const longBr = clothingPresentationBreakdown(florina, longOnly);
  const shortOnly: Record<string, Item> = {};
  const short = createItemFromTemplate('ilian-wool-tunic-short', {
    id: 'tmp_short',
    equippedSlot: 'shirt',
  });
  shortOnly[short.id] = short;
  const shortBr = clothingPresentationBreakdown(florina, shortOnly);
  console.log(
    `\nFlorina shirt-only: short military allure=${shortBr.effectiveAllure.toFixed(2)} cha=${shortBr.effectiveCharisma.toFixed(2)} skimpy=${shortBr.garments[0]?.skimpyImpulse.toFixed(2)}`
  );
  console.log(
    `                 long robe      allure=${longBr.effectiveAllure.toFixed(2)} cha=${longBr.effectiveCharisma.toFixed(2)} skimpy=${longBr.garments[0]?.skimpyImpulse.toFixed(2)}`
  );

  // Thin full robe high cling — allure from pierce, not short hem.
  const robe = createItemFromTemplate('fine-linen-dress', {
    id: 'tmp_cling_robe',
    equippedSlot: 'shirt',
  });
  // Force high cling / sheer on a long hem (coverage not skimpy).
  const robeTplHack = structuredClone(robe);
  // Runtime can't change template; simulate via wet + chemise-like by soaking and comparing pierce.
  robeTplHack.lewdStats = {
    ...robeTplHack.lewdStats,
    bonus: { ...robeTplHack.lewdStats.bonus },
    envWet01: 1,
  };
  const robeDry = clothingPresentationBreakdown(amberyl, {
    [robe.id]: robe,
  });
  const robeWet = clothingPresentationBreakdown(amberyl, {
    [robeTplHack.id]: robeTplHack,
  });
  console.log(
    `\nThin long dress cling path (Amberyl): dry allure=${robeDry.effectiveAllure.toFixed(2)} → wet ${robeWet.effectiveAllure.toFixed(2)} (hem not short; pierce dry=${robeDry.formPierce01.toFixed(2)} wet=${robeWet.formPierce01.toFixed(2)})`
  );

  // Male soaked shirt → charisma, not allure.
  const sDry = cloneKit('unit_sain');
  const sWet = cloneKit('unit_sain');
  // Unequip plate so shirt shows; soak tunic.
  for (const it of Object.values(sWet)) {
    if (it.equippedSlot === 'chest' || it.equippedSlot === 'shoulder' || it.equippedSlot === 'shin') {
      it.equippedSlot = null;
    }
  }
  for (const it of Object.values(sDry)) {
    if (it.equippedSlot === 'chest' || it.equippedSlot === 'shoulder' || it.equippedSlot === 'shin') {
      it.equippedSlot = null;
    }
  }
  soakSoftLayers(sWet, 1);
  const sd = clothingPresentationBreakdown(sain, sDry);
  const sw = clothingPresentationBreakdown(sain, sWet);
  console.log(`\nSain (♂) tunic without plate, dry vs soaked:`);
  console.log(
    `  dry  allure=${sd.effectiveAllure.toFixed(2)} charisma=${sd.effectiveCharisma.toFixed(2)}`
  );
  console.log(
    `  wet  allure=${sw.effectiveAllure.toFixed(2)} charisma=${sw.effectiveCharisma.toFixed(2)}`
  );
  console.log(
    `  Δallure=${(sw.effectiveAllure - sd.effectiveAllure).toFixed(2)} Δcharisma=${(sw.effectiveCharisma - sd.effectiveCharisma).toFixed(2)}`
  );

  const serraKit = cloneKit('unit_serra');
  const se = clothingPresentationBreakdown(serra, serraKit);
  console.log(
    `\nSerra fine dress kit: allure=${se.effectiveAllure.toFixed(2)} cha=${se.effectiveCharisma.toFixed(2)}`
  );

  let fail = false;
  if (!(wet.effectiveAllure > dry.effectiveAllure + 0.15)) {
    console.error('FAIL: soaked Amberyl should gain allure.');
    fail = true;
  }
  if (Math.abs(wet.effectiveCharisma - dry.effectiveCharisma) > 0.2) {
    console.error('FAIL: soaked Amberyl charisma should stay ~flat.');
    fail = true;
  }
  if (!(nude.effectiveAllure >= dry.effectiveAllure - 0.05)) {
    console.error('FAIL: nude Amberyl should be at least as alluring as clothed dry (exposure ceiling).');
    fail = true;
  }
  if (!(shortBr.effectiveAllure > longBr.effectiveAllure + 0.1)) {
    console.error('FAIL: short military tunic should beat long robe on allure for Florina.');
    fail = true;
  }
  if (!(shortBr.effectiveCharisma > longBr.effectiveCharisma)) {
    console.error('FAIL: military bias should raise charisma vs plain long robe.');
    fail = true;
  }
  if (!((shortBr.garments[0]?.skimpyImpulse ?? 0) > (longBr.garments[0]?.skimpyImpulse ?? 0))) {
    console.error('FAIL: short hem should outrank long hem on skimpy impulse.');
    fail = true;
  }
  if (!(robeWet.effectiveAllure > robeDry.effectiveAllure + 0.1)) {
    console.error('FAIL: wet thin long dress should raise allure via sheer/cling pierce.');
    fail = true;
  }
  if (!(sw.effectiveCharisma > sd.effectiveCharisma + 0.15)) {
    console.error('FAIL: soaked Sain shirt should raise charisma.');
    fail = true;
  }
  if (Math.abs(sw.effectiveAllure - sd.effectiveAllure) > 0.35) {
    console.error('FAIL: soaked Sain allure should not jump like female cling path.');
    fail = true;
  }
  if (!(presentationHeatMult(wet.effectiveAllure) > presentationHeatMult(dry.effectiveAllure))) {
    console.error('FAIL: presentation heat mult should rise with wet Amberyl allure.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();
