import { BiribiAddress } from './biribiParcels';

/**
 * Biribi Parcel Lockers — what comes out of a locker with no parcel in it. The choice is a fixed
 * calculation from the address, so a locker gives the same thing every time.
 */

export type BiribiRegion = 'everywhere' | 'there' | 'village' | 'dead';

export const regionForHub = (hub: number): BiribiRegion => {
  if (hub <= 200) return 'everywhere';
  if (hub <= 300) return 'there';
  if (hub <= 352) return 'village';
  return 'dead';
};

const MISDELIVERIES: Record<BiribiRegion, readonly string[]> = {
  everywhere: [
    'One stapler, addressed to a department that was abolished this morning.',
    'A satisfaction survey. It has already been completed on your behalf.',
    "Somebody else's lanyard. You are now expected at their two o'clock.",
    'An empty box, itemised and signed for in triplicate.',
  ],
  there: [
    'A steel-toed boot, travelling at 60mph. The crowd had bet on a hat.',
    'Half a sandwich. The crowd is arguing about who ate the other half.',
    "A bag of somebody else's rubbish. The crowd cheers anyway.",
    'A single boxing glove. Its owner is behind you.',
  ],
  village: [
    "Your neighbour's slippers. Your neighbour has already been told.",
    'A casserole dish with a note: "We noticed you were out until nine."',
    'Net curtains, slightly used. They are still warm.',
    'A parish newsletter. You are on page two.',
  ],
  dead: [
    'Gravel. It pours out of the locker and does not stop for some time.',
    'A parcel addressed to this locker, from this locker.',
    'A rusted door handle. The door it belongs to is now open somewhere.',
    'Nothing. Something inside pulls the door shut again.',
  ],
};

export const misdeliveryFor = ({ hub, door }: BiribiAddress): string => {
  const options = MISDELIVERIES[regionForHub(hub)];
  // '00' is the 38th door, so that it does not share a number with door '0'.
  const doorNumber = door === '00' ? 37 : Number(door);
  return options[(hub + doorNumber) % options.length];
};
