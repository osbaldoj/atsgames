import { entry } from "../quick/series";
import listing from "./listing.json";
import { Sort } from "../quick/sort";
export class Play extends Sort {
  pour = false;
  constructor(...args: ConstructorParameters<typeof Sort>) {
    super(...args);
    this.setup();
  }
}

export const create = entry(Play, 4, listing.controls);
