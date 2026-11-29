
import { userService } from '../src/services/api/user.service';

async function fillCommunities() {
  try {
    const res = await userService.getUsers({ limit: 100 });
    if (!res.success || !res.data) {
      console.error('Failed to fetch users');
      return;
    }

    // Handle both cases: res.data might be User[] or { users: User[] }
    const allUsers = Array.isArray(res.data) ? res.data : (res.data as any).users;
    
    if (!allUsers) {
       console.error('No users found in response');
       return;
    }

    const targetUsers = allUsers.filter((u: any) => !u.profile?.community || u.profile.community === 'N/A').slice(0, 5);

    if (targetUsers.length === 0) {
      console.log('No users found with empty community');
      return;
    }

    console.log('Found 5 users to update:');
    
    for (const user of targetUsers) {
      // Logic to guess community: 
      // If Mother Tongue is Punjabi -> Punjabi
      // If Mother Tongue is Hindi -> Hindi
      // If Mother Tongue is Gujarati -> Gujarati
      // Default to "General" if unknown
      
      let community = 'General';
      const mt = (user.profile?.mother_tongue || '').toLowerCase();
      
      if (mt.includes('punjabi')) community = 'Punjabi';
      else if (mt.includes('hindi')) community = 'Hindi';
      else if (mt.includes('gujarati')) community = 'Gujarati';
      else if (mt.includes('marathi')) community = 'Marathi';
      else if (mt.includes('bengali')) community = 'Bengali';
      
      const updateRes = await userService.updateUserDetails(user.user_id, {
        profile: {
          ...user.profile,
          community: community
        }
      });

      if (updateRes.success) {
        console.log(`${user.email} | ${community} | ${user.full_name}`);
      } else {
        console.log(`Failed to update ${user.email}: ${updateRes.message}`);
      }
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

fillCommunities();
