import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCatalog } from './seedData';
import {
  applyStaffOverrideToCatalog,
  buildPrintSlip,
  isHandoffExpired,
  parseTransportUtterance,
  parseVoiceCommand,
  recommendTransport,
  sanitizeHandoffPayload,
  searchSupermarketProducts,
  searchTrainsByDestination,
} from './vaaniLogic';
import { TransportSlotState } from './types';

const emptySlot: TransportSlotState = {
  originId: 'secunderabad-hub',
  destination: null,
  ambiguousCandidates: [],
  bags: null,
  priority: null,
  selectedOptionId: null,
  agreedFareInr: null,
  lastUnclearPart: null,
};

test('matches "River Hostel with two bags" across English, Hindi, Telugu, and mixed speech', () => {
  const catalog = createInitialCatalog();

  const en = parseTransportUtterance('River Hostel with two bags', emptySlot, catalog);
  assert.equal(en.nextState.destination?.id, 'river-hostel');
  assert.equal(en.nextState.bags, 2);
  assert.deepEqual(en.missingQuestions, ['priority']);

  const hi = parseTransportUtterance('दो बैग के साथ रिवर हॉस्टल जाना है', emptySlot, catalog);
  assert.equal(hi.nextState.destination?.id, 'river-hostel');
  assert.equal(hi.nextState.bags, 2);

  const te = parseTransportUtterance('రెండు బ్యాగులతో రివర్ హాస్టల్ వెళ్ళాలి', emptySlot, catalog);
  assert.equal(te.nextState.destination?.id, 'river-hostel');
  assert.equal(te.nextState.bags, 2);

  const mixed = parseTransportUtterance('River hostel do bag ke saath, sasta wala chahiye', emptySlot, catalog);
  assert.equal(mixed.nextState.destination?.id, 'river-hostel');
  assert.equal(mixed.nextState.bags, 2);
  assert.equal(mixed.nextState.priority, 'cost');
  assert.deepEqual(mixed.missingQuestions, []);
});

test('handles ambiguity by returning candidate names and landmarks', () => {
  const catalog = createInitialCatalog();
  const res = parseTransportUtterance('Take me to Gandhi', emptySlot, catalog);
  assert.equal(res.needsClarification, true);
  assert.equal(res.nextState.destination, null);
  assert.equal(res.nextState.ambiguousCandidates.length, 3);
  assert.ok(res.nextState.ambiguousCandidates.some((c) => c.id === 'gandhi-hospital'));
});

test('retains understood details on noise and preserves context on self-correction', () => {
  const catalog = createInitialCatalog();
  const noisy = parseTransportUtterance('[noise] ??? with two bags', emptySlot, catalog);
  assert.equal(noisy.unclearNoiseDetected, true);
  assert.equal(noisy.nextState.bags, 2);
  assert.equal(noisy.nextState.destination, null);
  assert.equal(noisy.nextState.lastUnclearPart, 'destination');

  // Follow-up provides destination without repeating bag count
  const clarified = parseTransportUtterance('River Hostel', noisy.nextState, catalog);
  assert.equal(clarified.nextState.destination?.id, 'river-hostel');
  assert.equal(clarified.nextState.bags, 2);

  // Self-correction updates bags & priority while preserving destination
  const corrected = parseTransportUtterance('actually three bags and least walking', clarified.nextState, catalog);
  assert.equal(corrected.nextState.destination?.id, 'river-hostel');
  assert.equal(corrected.nextState.bags, 3);
  assert.equal(corrected.nextState.priority, 'walk');
});

test('recommends bus, auto, or cab accurately based on stated preference and explains why', () => {
  const catalog = createInitialCatalog();
  const byCost = recommendTransport(catalog.transportOptions, 2, 'cost');
  assert.equal(byCost.recommendedOption.mode, 'bus');
  assert.equal(byCost.recommendedOption.fareInr, 30);

  const byWait = recommendTransport(catalog.transportOptions, 2, 'wait');
  assert.equal(byWait.recommendedOption.mode, 'auto');
  assert.equal(byWait.recommendedOption.waitMinutes, 5);

  const byWalk = recommendTransport(catalog.transportOptions, 2, 'walk');
  assert.equal(byWalk.recommendedOption.mode, 'cab');
  assert.equal(byWalk.recommendedOption.walkMeters, 50);
});

test('searches supermarket products by price ceiling and description without product name', () => {
  const catalog = createInitialCatalog();
  const res = searchSupermarketProducts(
    catalog.products,
    'Washing liquid below ₹200',
    'nirmala-fresh-mart'
  );
  assert.equal(res.maxPriceInr, 200);
  assert.equal(res.stockedMatches.length, 2);
  assert.equal(res.unavailableMatches.length, 1);

  const hindiDesc = searchSupermarketProducts(
    catalog.products,
    'kapde dhone ka liquid 200 se kam',
    'nirmala-fresh-mart'
  );
  assert.equal(hindiDesc.stockedMatches.length, 2);
  assert.equal(hindiDesc.unavailableMatches.length, 1);

  const unverifiedSearch = searchSupermarketProducts(
    catalog.products,
    'baby wipes',
    'nirmala-fresh-mart'
  );
  assert.equal(unverifiedSearch.hasUnverified, true);
});

test('deduplicates identical scripts on printed slip and marks demo invalid for travel', () => {
  const enSlip = buildPrintSlip({
    language: 'en',
    destinationSelectedScript: 'Musi River Youth Hostel',
    destinationLocalScript: 'మూసీ రివర్ యూత్ హాస్టల్',
    serviceIdentifier: 'Auto Stand B · Metered',
    modeLabel: 'Auto-Rickshaw',
    boardingPoint: 'Auto Stand B',
    directions: ['Step 1'],
    fareAmount: 150,
    fareStatus: 'agreed',
    timestampIso: '2026-11-28T10:20:00+05:30',
  });
  assert.equal(enSlip.secondaryLocalDestination, 'మూసీ రివర్ యూత్ హాస్టల్');
  assert.match(enSlip.demoDisclaimer, /INVALID FOR TRAVEL/i);

  const teSlip = buildPrintSlip({
    language: 'te',
    destinationSelectedScript: 'మూసీ రివర్ యూత్ హాస్టల్',
    destinationLocalScript: 'మూసీ రివర్ యూత్ హాస్టల్',
    serviceIdentifier: 'Auto Stand B',
    modeLabel: 'ఆటో-రిక్షా',
    boardingPoint: 'ఆటో స్టాండ్ B',
    directions: ['Step 1'],
    fareAmount: 150,
    fareStatus: 'estimated',
    timestampIso: '2026-11-28T10:20:00+05:30',
  });
  assert.equal(teSlip.secondaryLocalDestination, null);
});

test('sanitizes QR handoff payload to exclude transcripts, audio, and payment details and enforces 30-min expiry', () => {
  const clean = sanitizeHandoffPayload({
    language: 'hi',
    destinationId: 'river-hostel',
    destinationName: 'मूसी रिवर यूथ हॉस्टल',
    destinationLocal: 'మూసీ రివర్ యూత్ హాస్టల్',
    bags: 2,
    priority: 'walk',
    selectedOptionId: 'opt-cab-bay-3',
    serviceIdentifier: 'Sedan Cab · Bay 3',
    mode: 'cab',
    fareAmount: 220,
    fareStatus: 'estimated',
    boardingPoint: 'Covered Cab Bay 3',
    directions: ['Turn right'],
    transcript: 'SECRET TRANSCRIPT',
    rawAudioBase64: 'SECRET AUDIO',
    paymentCard: '4111-1111',
  });
  assert.equal('transcript' in clean, false);
  assert.equal('rawAudioBase64' in clean, false);
  assert.equal('paymentCard' in clean, false);

  const now = Date.parse('2026-11-28T10:30:00Z');
  assert.equal(isHandoffExpired('2026-11-28T10:59:00Z', now), false);
  assert.equal(isHandoffExpired('2026-11-28T10:29:59Z', now), true);
});

test('voice commands recognize stop, back, and change language across all three languages', () => {
  assert.deepEqual(parseVoiceCommand('Stop'), { type: 'stop' });
  assert.deepEqual(parseVoiceCommand('वापस'), { type: 'back' });
  assert.deepEqual(parseVoiceCommand('తెలుగు'), { type: 'change_language', target: 'te' });
  assert.deepEqual(parseVoiceCommand('Change language to Hindi'), {
    type: 'change_language',
    target: 'hi',
  });
});

test('staff overrides immediately update subsequent transport, train platform, and store queries', () => {
  const initial = createInitialCatalog();
  const updated1 = applyStaffOverrideToCatalog(initial, {
    category: 'train',
    targetId: 'trn-12714',
    changes: { platform: 'Platform 6', statusType: 'live', statusNote: 'Platform changed to 6' },
    summary: 'Moved Satavahana Express to Platform 6',
  });
  const warangalTrains = searchTrainsByDestination(updated1.trains, 'Warangal');
  assert.equal(warangalTrains[0].platform, 'Platform 6');
  assert.equal(warangalTrains[0].statusType, 'live');

  const updated2 = applyStaffOverrideToCatalog(updated1, {
    category: 'product',
    targetId: 'prod-roots-harvest',
    changes: { stockStatus: 'in_stock', availabilityVerified: true },
    summary: 'Restocked Roots & Harvest Washing Liquid',
  });
  const searchAfter = searchSupermarketProducts(
    updated2.products,
    'Washing liquid below ₹200',
    'nirmala-fresh-mart'
  );
  assert.equal(searchAfter.stockedMatches.length, 3);
  assert.equal(searchAfter.unavailableMatches.length, 0);
});
