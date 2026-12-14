import { entry } from "../quick/series";
import listing from "./listing.json";
import { Sort } from "../quick/sort";
export class Play extends Sort {
  pour = true;
  constructor(...args: ConstructorParameters<typeof Sort>) {
    super(...args);
    this.setup();
  }
}

export const create = entry(Play, 2, listing.controls);
