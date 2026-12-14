use chrono::NaiveDate;
use haid_vault::Vault;
use std::{env, fs, path::PathBuf, process::ExitCode};

fn main() -> ExitCode {
    match run(env::args().skip(1).collect()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("error: {error}");
            eprintln!("\n{}", usage());
            ExitCode::FAILURE
        }
    }
}

fn run(args: Vec<String>) -> Result<(), String> {
    if matches!(args.as_slice(), [flag] if flag == "--help" || flag == "-h") {
        println!("{}", usage());
        return Ok(());
    }

    let (vault_root, command) = parse_vault_option(args)?;
    let vault = Vault::new(vault_root);

    match command.as_slice() {
        [command, date] if command == "load" => load(&vault, date),
        [command, date, file] if command == "save" => save(&vault, date, file),
        [command] if command == "cleanup" => {
            vault
                .cleanup_stale_temps()
                .map_err(|error| error.to_string())?;
            println!("Cleaned stale temporary files.");
            Ok(())
        }
        _ => Err("invalid command or arguments".into()),
    }
}

fn parse_vault_option(mut args: Vec<String>) -> Result<(PathBuf, Vec<String>), String> {
    let mut vault_root = env::current_dir().map_err(|error| error.to_string())?;
    if args.first().is_some_and(|argument| argument == "--vault") {
        if args.len() < 3 {
            return Err("--vault requires a path and a command".into());
        }
        vault_root = PathBuf::from(args.remove(1));
        args.remove(0);
    }
    Ok((vault_root, args))
}

fn load(vault: &Vault, date: &str) -> Result<(), String> {
    let date = parse_date(date)?;
    let Some((entry, overall)) = vault.load_day(date).map_err(|error| error.to_string())? else {
        println!("No entry for {date}.");
        return Ok(());
    };

    println!("date: {}", entry.data.date);
    println!("overall: {}", format_score(overall));
    println!();
    print!("{}", entry.body);
    Ok(())
}

fn save(vault: &Vault, date: &str, file: &str) -> Result<(), String> {
    let date = parse_date(date)?;
    let source = fs::read_to_string(file).map_err(|error| format!("{file}: {error}"))?;
    vault
        .save_day(date, &source)
        .map_err(|error| error.to_string())?;
    println!("Saved {}.", vault.entry_path(date).display());
    Ok(())
}

fn parse_date(value: &str) -> Result<NaiveDate, String> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|_| format!("invalid date {value:?}; expected YYYY-MM-DD"))
}

fn format_score(score: Option<f64>) -> String {
    score.map_or_else(|| "none".into(), |score| score.to_string())
}

fn usage() -> &'static str {
    "usage: haid [--vault PATH] <load DATE | save DATE FILE | cleanup>"
}
