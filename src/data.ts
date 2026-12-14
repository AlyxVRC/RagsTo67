import needs from "../design/data/needs.json";
import skills from "../design/data/skills.json";
import traits from "../design/data/traits.json";
import activities from "../design/data/activities.json";
import jobs from "../design/data/jobs.json";
import courses from "../design/data/courses.json";
import locations from "../design/data/locations.json";
import furniture from "../design/data/furniture.json";
import homes from "../design/data/homes.json";
import qualifications from "../design/data/qualifications.json";

type Database<T> = { _doc: string; items: T[] };
const live = <T extends { status?: string }>(database: Database<T>): T[] =>
  database.items.filter(item => item.status === "live");
export const liveNeeds = live(needs);
export const liveSkills = live(skills);
export const allSkills = skills.items;
export const liveTraits = live(traits);
export const liveActivities = live(activities);
export const liveJobs = live(jobs);
export const liveCourses = live(courses);
export const liveLocations = live(locations);
export const liveFurniture = live(furniture);
export const liveHomes = live(homes);
export const liveQualifications = live(qualifications);
export const neighbourhoods = locations.neighbourhoods;
export const skillIds = liveSkills.map(item => item.id);
export const needIds = liveNeeds.map(item => item.id);
