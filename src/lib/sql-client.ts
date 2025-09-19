// SQL Server client for fetching users data
import { User } from './database';

const SQL_CONFIG = {
  server: 'localhost',
  database: 'prod-tms-eus2-db',
  user: 'sa',
  password: 'root',
  options: {
    encrypt: false, // Use this if you're on a local dev machine
    trustServerCertificate: true // Use this if you're on a local dev machine
  }
};

export async function fetchUsersFromSQL(): Promise<User[]> {
  try {
    // Call our API endpoint to fetch users from SQL Server
    const response = await fetch('/api/users/fetch-sql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        config: SQL_CONFIG
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.error || 'Failed to fetch users from SQL');
    }

    return data.users;
  } catch (error) {
    console.error('Error fetching users from SQL:', error);
    throw error;
  }
}

// Initialize users data - check IndexedDB first, then SQL if needed
export async function initializeUsersData(): Promise<User[]> {
  const { dbManager } = await import('./database');
  
  try {
    // Initialize the database
    await dbManager.init();
    
    // Check if users already exist in IndexedDB
    const usersExist = await dbManager.checkIfUsersExist();
    
    if (usersExist) {
      console.log('Users found in IndexedDB, using cached data');
      return await dbManager.getAllUsers();
    }
    
    console.log('No users in IndexedDB, fetching from SQL Server...');
    
    // Fetch from SQL Server
    const users = await fetchUsersFromSQL();
    
    // Store in IndexedDB for future use
    await dbManager.storeUsers(users);
    
    console.log(`Stored ${users.length} users in IndexedDB`);
    return users;
    
  } catch (error) {
    console.error('Error initializing users data:', error);
    
    // Try to return any existing data from IndexedDB as fallback
    try {
      const existingUsers = await dbManager.getAllUsers();
      if (existingUsers.length > 0) {
        console.log('Using existing IndexedDB data as fallback');
        return existingUsers;
      }
    } catch (fallbackError) {
      console.error('No fallback data available:', fallbackError);
    }
    
    throw error;
  }
}