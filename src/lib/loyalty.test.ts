import {describe,it,expect} from "vitest";
const earn=(total:number)=>Math.floor(total/1000);
const reverse=(earned:number,refunded:number,total:number,already:number)=>Math.max(0,Math.floor(earned*refunded/total)-already);
describe("règles de fidélité",()=>{it("attribue un point par tranche complète de 1 000 FCFA",()=>{expect(earn(0)).toBe(0);expect(earn(999)).toBe(0);expect(earn(1000)).toBe(1);expect(earn(2999)).toBe(2);});it("retire les points au prorata des remboursements cumulés",()=>{expect(reverse(10,5000,10000,0)).toBe(5);expect(reverse(10,10000,10000,5)).toBe(5);});it("évite une double reprise",()=>{expect(reverse(10,5000,10000,5)).toBe(0);});});
