#[test_only]
module gullak::piggy_bank_tests {
    use std::signer;
    use aptos_framework::account;
    use aptos_framework::aptos_coin::{Self, AptosCoin};
    use aptos_framework::coin;
    use aptos_framework::timestamp;
    use gullak::piggy_bank;

    const START_BALANCE: u64 = 1000;

    fun setup(framework: &signer, admin: &signer, user: &signer) {
        timestamp::set_time_has_started_for_testing(framework);
        let (burn_cap, mint_cap) = aptos_coin::initialize_for_test(framework);
        account::create_account_for_test(signer::address_of(admin));
        account::create_account_for_test(signer::address_of(user));
        coin::register<AptosCoin>(user);
        coin::deposit(signer::address_of(user), coin::mint<AptosCoin>(START_BALANCE, &mint_cap));
        coin::destroy_burn_cap(burn_cap);
        coin::destroy_mint_cap(mint_cap);
        piggy_bank::init_for_test(admin);
    }

    #[test(framework = @0x1, admin = @gullak, user = @0xb0b)]
    fun deposit_withdraw_and_break(framework: &signer, admin: &signer, user: &signer) {
        setup(framework, admin, user);
        let addr = signer::address_of(user);
        piggy_bank::create_piggy_bank(user, 500, 0);
        piggy_bank::deposit(user, 600);
        assert!(piggy_bank::get_balance(addr) == 600, 0);
        assert!(piggy_bank::is_goal_reached(addr), 1);
        assert!(piggy_bank::get_progress_percentage(addr) == 100, 2);
        piggy_bank::withdraw(user, 100);
        assert!(piggy_bank::get_balance(addr) == 500, 3);
        piggy_bank::break_piggy_bank(user);
        assert!(!piggy_bank::piggy_bank_exists(addr), 4);
        assert!(coin::balance<AptosCoin>(addr) == START_BALANCE, 5);
    }

    #[test(framework = @0x1, admin = @gullak, user = @0xb0b)]
    fun lock_expires(framework: &signer, admin: &signer, user: &signer) {
        setup(framework, admin, user);
        piggy_bank::create_piggy_bank(user, 500, 60);
        piggy_bank::deposit(user, 200);
        assert!(!piggy_bank::is_unlocked(signer::address_of(user)), 0);
        timestamp::fast_forward_seconds(61);
        piggy_bank::withdraw(user, 200);
        assert!(coin::balance<AptosCoin>(signer::address_of(user)) == START_BALANCE, 1);
    }

    #[test(framework = @0x1, admin = @gullak, user = @0xb0b)]
    #[expected_failure(abort_code = 0x50007, location = gullak::piggy_bank)]
    fun locked_withdraw_fails(framework: &signer, admin: &signer, user: &signer) {
        setup(framework, admin, user);
        piggy_bank::create_piggy_bank(user, 500, 60);
        piggy_bank::deposit(user, 200);
        piggy_bank::withdraw(user, 1);
    }

    #[test(framework = @0x1, admin = @gullak, user = @0xb0b)]
    #[expected_failure(abort_code = 0x50007, location = gullak::piggy_bank)]
    fun locked_break_fails(framework: &signer, admin: &signer, user: &signer) {
        setup(framework, admin, user);
        piggy_bank::create_piggy_bank(user, 500, 60);
        piggy_bank::break_piggy_bank(user);
    }

    #[test(framework = @0x1, admin = @gullak, user = @0xb0b)]
    fun emergency_ignores_lock(framework: &signer, admin: &signer, user: &signer) {
        setup(framework, admin, user);
        piggy_bank::create_piggy_bank(user, 500, 60);
        piggy_bank::deposit(user, 200);
        piggy_bank::emergency_withdraw_all(user);
        assert!(piggy_bank::get_balance(signer::address_of(user)) == 0, 0);
        assert!(coin::balance<AptosCoin>(signer::address_of(user)) == START_BALANCE, 1);
    }

    #[test(framework = @0x1, admin = @gullak, user = @0xb0b)]
    #[expected_failure(abort_code = 0x10003, location = gullak::piggy_bank)]
    fun overdraw_fails(framework: &signer, admin: &signer, user: &signer) {
        setup(framework, admin, user);
        piggy_bank::create_piggy_bank(user, 500, 0);
        piggy_bank::deposit(user, 10);
        piggy_bank::withdraw(user, 11);
    }

    #[test(framework = @0x1, admin = @gullak, user = @0xb0b)]
    #[expected_failure(abort_code = 0x1000a, location = gullak::piggy_bank)]
    fun zero_deposit_fails(framework: &signer, admin: &signer, user: &signer) {
        setup(framework, admin, user);
        piggy_bank::create_piggy_bank(user, 500, 0);
        piggy_bank::deposit(user, 0);
    }
}
