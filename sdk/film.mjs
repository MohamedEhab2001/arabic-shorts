import {performanceProfile,tiers} from './performance.mjs';
import {editList} from './shots.mjs';

// Rendering budgets never influence action timing, grips, cuts or visibility.
export function filmBudget(name) {
  const {level,textureScale,shadow}=performanceProfile(name);
  return Object.freeze({level,textureScale,shadow,substeps:[2,2,3,3,4][level],
    folds:level>=3,iterations:5+level*2,clothColumns:9+level*2});
}
export function filmPlan(shots,available) {
  if (!Array.isArray(available) || !available.every(name=>tiers.includes(name)))
    throw Error('Invalid available tiers');
  const name=tiers.findLast(t=>available.includes(t));
  if (!name) throw Error('No supported quality');
  const edit=editList(shots);
  return {...edit,name,budget:filmBudget(name)};
}
