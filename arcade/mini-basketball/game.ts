import { entry } from "../quick/series";
import listing from "./listing.json";
import { Toss } from "../quick/toss";
export class Play extends Toss {
  paper = false;
}

export const create = entry(Play, 1, listing.controls);
