import {NATIVE_OBSTACLE_COURSE_RESOURCE_INVENTORY as inventory} from './native-obstacle-course-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Optional obstacle course art merged into the canonical Rez module; older bundles omit it.
const provider=createFixedNativeResourceProvider({inventory,scope:'obstacle-course-resources',label:'Native obstacle course resources',endpoint:'/api/native-obstacle-course-resources',maxResourceBytes:5412881,maxTotalBytes:5554824});
export const createNativeObstacleCourseResourcesFromPayload=provider.fromPayload;
