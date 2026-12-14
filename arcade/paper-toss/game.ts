import { entry } from "../quick/series";
import listing from "./listing.json";
import { Toss } from "../quick/toss";
export class Play extends Toss {
  paper = true;
}

export const create = entry(Play, 3, listing.controls);
